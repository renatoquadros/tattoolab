import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveTattooSchema } from "@/lib/validations/tattoo.schema";
import { SafeFetchError, safeFetchImage } from "@/lib/safe-fetch";
import { decodeImageDataUrl } from "@/lib/image-data-url";
import { encodeSettings } from "@/lib/saved-settings";
import { isProfileComplete } from "@/lib/profile";
import {
  deleteStoredImage,
  isOwnStoredUrl,
  readLocalFile,
  storeImage,
} from "@/lib/storage";

/**
 * Obtém os bytes da tatuagem a salvar. URLs remotas passam pela lista de
 * domínios permitidos. Se a URL já é um arquivo nosso (ex.: salvar a mesma
 * tatuagem em outra parte do corpo a partir do perfil), só aceitamos se ele
 * pertencer a algum registro do próprio usuário — nunca o arquivo de outra pessoa.
 */
async function loadTattooBytes(url: string, userId: string) {
  if (isOwnStoredUrl(url)) {
    const owned = await prisma.savedTattoo.findFirst({ where: { userId, imageUrl: url } });
    if (!owned) throw new SafeFetchError("Imagem não encontrada.", 404);

    if (url.startsWith("/api/uploads/")) {
      const name = url.slice("/api/uploads/".length);
      const file = await readLocalFile(name);
      if (!file) throw new SafeFetchError("Imagem não encontrada.", 404);
      return { buffer: file.data, ext: name.split(".").pop() ?? "png" };
    }
  }
  return safeFetchImage(url);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Faça login para salvar no seu perfil." }, { status: 401 });
  }
  const userId = session.user.id;

  // Quem entrou pelo Google precisa completar o cadastro (idade mínima) antes de salvar.
  // O token pode estar desatualizado; na dúvida, confere o banco (a verdade).
  if (session.user.profileComplete === false) {
    const row = await prisma.user.findUnique({ where: { id: userId }, select: { birthDate: true } });
    if (!row || !isProfileComplete(row.birthDate)) {
      return NextResponse.json(
        { error: "Complete seu cadastro para salvar.", code: "PROFILE_INCOMPLETE" },
        { status: 403 }
      );
    }
  }

  const body = await req.json().catch(() => null);
  const parsed = saveTattooSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;

  // Valida a composição ANTES de gravar qualquer coisa (evita arquivos órfãos em requisições inválidas).
  // O formato é detectado pelos BYTES (não pelo que o cliente declara): JPEG/PNG/WEBP, nada de SVG/HTML.
  const composite = decodeImageDataUrl(data.compositeDataUrl);
  if (!composite) {
    return NextResponse.json({ error: "Imagem composta inválida." }, { status: 400 });
  }

  // Decalque enviado pelo usuário: valida o formato REAL (pelos bytes) antes de gravar qualquer coisa.
  let uploadedTattoo: ReturnType<typeof decodeImageDataUrl> = null;
  if (data.tattooDataUrl) {
    uploadedTattoo = decodeImageDataUrl(data.tattooDataUrl);
    if (!uploadedTattoo) {
      return NextResponse.json(
        { error: "A imagem do decalque precisa ser PNG, JPG ou WEBP válida (até 10 MB)." },
        { status: 400 }
      );
    }
  }

  // Arquivos criados NESTA requisição: se algo falhar adiante, apagamos para não deixar lixo.
  const created: string[] = [];

  try {
    // Com `id` (editando um item já salvo): ATUALIZA esse item. Sem `id`: cria um novo — a mesma
    // tatuagem pode ser testada em fotos diferentes e cada teste é um item próprio.
    // O item precisa ser do próprio usuário (nunca atualizamos o de outra pessoa).
    const existing = data.id
      ? await prisma.savedTattoo.findFirst({ where: { id: data.id, userId } })
      : null;
    if (data.id && !existing) {
      return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
    }
    // Guarda ANTES de atualizar: depois do update este valor já seria o novo.
    const previousCompositeUrl = existing?.compositeUrl ?? null;

    // 1) Imagem da tatuagem: reaproveita a cópia que JÁ PERTENCE a este registro do usuário
    //    (nunca a URL enviada pelo cliente — ela poderia apontar para o arquivo de outra
    //    pessoa, que seria apagado junto com este item). Senão baixa e armazena.
    let tattooUrl: string;
    if (existing && isOwnStoredUrl(existing.imageUrl) && !uploadedTattoo) {
      tattooUrl = existing.imageUrl;
    } else if (uploadedTattoo) {
      tattooUrl = (await storeImage(uploadedTattoo.buffer, uploadedTattoo.ext)).url;
      created.push(tattooUrl);
    } else {
      const fetched = await loadTattooBytes(data.imageUrl as string, userId);
      tattooUrl = (await storeImage(fetched.buffer, fetched.ext)).url;
      created.push(tattooUrl);
    }
    // Se o decalque foi trocado, a cópia antiga da tatuagem ficou órfã.
    const previousTattooUrl =
      existing && uploadedTattoo && existing.imageUrl !== tattooUrl ? existing.imageUrl : null;

    // 2) Composição (tatuagem sobre o corpo)
    const compositeUrl = (await storeImage(composite.buffer, composite.ext)).url;
    created.push(compositeUrl);

    const fields = {
      sourceProvider: data.sourceProvider,
      sourceId: data.sourceId,
      imageUrl: tattooUrl,
      thumbnailUrl: data.thumbnailUrl ?? null,
      category: data.category ?? null,
      style: data.style ?? null,
      art: data.art ?? null,
      // Opacidade, curvatura, eixo, realismo e deformação não têm coluna própria; ver src/lib/saved-settings.ts.
      keyword: encodeSettings({
        opacity: data.opacity,
        curvature: data.curvature,
        axis: data.axis,
        skin: data.skin,
        mesh: data.mesh,
      }),
      posX: data.posX,
      posY: data.posY,
      scale: data.scale,
      rotation: data.rotation,
      compositeUrl,
    };

    const saved = existing
      ? await prisma.savedTattoo.update({ where: { id: existing.id }, data: fields })
      : await prisma.savedTattoo.create({ data: { ...fields, userId } });

    // A composição anterior ficou órfã: apaga (melhor esforço).
    if (previousCompositeUrl && previousCompositeUrl !== compositeUrl) {
      void deleteStoredImage(previousCompositeUrl);
    }
    if (previousTattooUrl) void deleteStoredImage(previousTattooUrl);

    return NextResponse.json({ saved }, { status: existing ? 200 : 201 });
  } catch (err) {
    await Promise.all(created.map((url) => deleteStoredImage(url)));
    if (err instanceof SafeFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Erro ao salvar tatuagem:", err);
    return NextResponse.json({ error: "Não foi possível salvar agora." }, { status: 500 });
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const tattoos = await prisma.savedTattoo.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ tattoos });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : null;
  if (!id) return NextResponse.json({ error: "id é obrigatório" }, { status: 400 });

  const row = await prisma.savedTattoo.findFirst({ where: { id, userId: session.user.id } });
  if (!row) return NextResponse.json({ success: true });

  await prisma.savedTattoo.delete({ where: { id: row.id } });
  await Promise.all([deleteStoredImage(row.imageUrl), deleteStoredImage(row.compositeUrl)]);

  return NextResponse.json({ success: true });
}
