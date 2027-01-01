import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { completeProfileSchema } from "@/lib/validations/auth.schema";
import { isProfileComplete } from "@/lib/profile";

/**
 * Segunda etapa de quem entrou com o Google: escolher o nome de usuário e informar a
 * data de nascimento (mantém a regra de idade mínima do cadastro por e-mail/senha).
 * Só vale UMA vez: depois disso a data não muda (evita burlar a regra de idade); novas
 * tentativas respondem ok sem alterar nada.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = completeProfileSchema.safeParse(body);
  if (!parsed.success) {
    const first = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
    return NextResponse.json(
      { error: first ?? "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, birthDate: true },
  });
  if (!user) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  // Já completo (ex.: duplo clique, ou o envio anterior deu certo mas a tela não avançou):
  // NÃO é erro. Nada é alterado (a data de nascimento só pode ser definida uma vez) e o
  // cliente segue em frente.
  if (isProfileComplete(user.birthDate)) {
    return NextResponse.json({ ok: true, alreadyComplete: true });
  }

  const { username, birthDate } = parsed.data;
  const taken = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (taken && taken.id !== user.id) {
    return NextResponse.json({ error: "Esse nome de usuário já está em uso." }, { status: 409 });
  }

  try {
    await prisma.user.update({ where: { id: user.id }, data: { username, birthDate } });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Esse nome de usuário já está em uso." }, { status: 409 });
    }
    console.error("Erro ao completar cadastro:", err);
    return NextResponse.json({ error: "Não foi possível salvar agora." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
