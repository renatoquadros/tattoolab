import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getImageById } from "@/lib/image-providers";
import { TryOnEditor } from "@/components/tryon/TryOnEditor";
import { decodeSettings, lookFromSettings } from "@/lib/saved-settings";
import type { InitialLook } from "@/store/useTryOnStore";
import type { ImageProvider, TattooImage, TattooTransform } from "@/types";

/**
 * /try-on/<provider>-<id>   → tatuagem de uma busca
 * /try-on/saved-<id>        → item salvo no perfil (a foto do corpo é pedida de novo)
 * /try-on/upload            → decalque enviado pelo usuário (fica só no navegador até salvar)
 *
 * Em todos, o editor pede a foto do corpo do usuário (passo 2) antes de abrir o canvas.
 */

/** Marcador: o editor mostra a tela de envio enquanto o usuário não escolhe o arquivo. */
const UPLOAD_PLACEHOLDER: TattooImage = {
  id: "upload",
  sourceId: "upload",
  provider: "upload",
  imageUrl: "",
  fullUrl: "",
  thumbnailUrl: "",
  width: 0,
  height: 0,
  description: null,
  authorName: null,
  authorUrl: null,
};
export default async function TryOnPage({
  params,
}: {
  params: Promise<{ imageId: string }>;
}) {
  const { imageId } = await params;
  const id = decodeURIComponent(imageId);

  let tattoo: TattooImage | null = null;
  let savedId: string | undefined;
  let initialLook: InitialLook | undefined;
  let initialTransform: TattooTransform | undefined;

  if (id.startsWith("saved-")) {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");

    const row = await prisma.savedTattoo.findFirst({
      where: { id: id.slice("saved-".length), userId: session.user.id },
    });
    if (!row) notFound();

    tattoo = {
      id: `${row.sourceProvider}-${row.sourceId}`,
      sourceId: row.sourceId,
      provider: row.sourceProvider as ImageProvider,
      imageUrl: row.imageUrl,
      fullUrl: row.imageUrl,
      thumbnailUrl: row.thumbnailUrl ?? row.imageUrl,
      width: 0,
      height: 0,
      description: null,
      authorName: null,
      authorUrl: null,
      category: row.category ?? undefined,
      style: row.style ?? undefined,
      art: row.art ?? undefined,
    };

    savedId = row.id;
    initialLook = lookFromSettings(decodeSettings(row.keyword));
    if (row.posX != null && row.posY != null && row.scale != null && row.rotation != null) {
      initialTransform = {
        x: row.posX,
        y: row.posY,
        scale: Math.abs(row.scale) || 1,
        rotation: row.rotation,
        // O sinal da escala guarda o espelhamento (ver tattoo.schema.ts).
        flipped: row.scale < 0,
        opacity: decodeSettings(row.keyword).opacity ?? 1,
      };
    }
  } else if (id === "upload") {
    tattoo = UPLOAD_PLACEHOLDER;
  } else {
    tattoo = await getImageById(id);
  }

  if (!tattoo) notFound();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Teste virtual</h1>
      <TryOnEditor tattoo={tattoo} initialTransform={initialTransform} initialLook={initialLook} savedId={savedId} />
    </div>
  );
}
