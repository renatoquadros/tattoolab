import { z } from "zod";
import { MAX_OPACITY, MIN_OPACITY } from "@/lib/saved-settings";
import { CONTROL_COUNT, MAX_CONTROL_OFFSET } from "@/lib/warp/mesh";

export const saveTattooSchema = z
  .object({
    /**
     * Presente quando o usuário está editando um item que já salvou (aberto pelo perfil, ou
     * salvo antes nesta mesma sessão): o servidor ATUALIZA esse item em vez de criar outro.
     */
    id: z.string().min(1).max(60).optional(),

    /** URL da tatuagem (remota permitida ou já armazenada por nós). Ausente quando vem `tattooDataUrl`. */
    imageUrl: z.string().min(1).max(2000).optional(),
    /** Decalque enviado pelo usuário, como data URL (png/jpeg/webp). */
    tattooDataUrl: z
      .string()
      .startsWith("data:image/")
      .max(14_000_000, "Imagem do decalque grande demais")
      .optional(),
    thumbnailUrl: z.string().max(2000).optional(),
    sourceProvider: z.enum(["pixabay", "curated", "unsplash", "pexels", "upload"]),
    sourceId: z.string().min(1).max(100),

    category: z.string().max(60).optional(),
    style: z.string().max(60).optional(),
    art: z.string().max(60).optional(),

    posX: z.number().finite(),
    posY: z.number().finite(),
    /**
     * O sinal da escala guarda o espelhamento (negativo = espelhada), assim não
     * precisamos de coluna nova no banco.
     */
    scale: z.number().finite().refine((n) => n !== 0, "escala inválida"),
    rotation: z.number().finite(),
    /** 1 = opaca; menor = mais transparente. */
    opacity: z.number().finite().min(MIN_OPACITY).max(MAX_OPACITY).default(1),

    /** Ajuste ao relevo do corpo e realismo da pele (guardados junto da opacidade; ver saved-settings.ts). */
    curvature: z.number().finite().min(0).max(1).default(0),
    axis: z.number().finite().min(-90).max(90).default(0),
    skin: z.number().finite().min(0).max(1).default(0),
    mesh: z.array(z.number().finite().min(-MAX_CONTROL_OFFSET).max(MAX_CONTROL_OFFSET)).length(CONTROL_COUNT * 2).optional(),

    /** Foto do teste (tatuagem sobre o corpo), gerada no navegador (data URL; JPEG, ou PNG/WEBP). */
    compositeDataUrl: z
      .string()
      .startsWith("data:image/")
      .max(14_000_000, "Imagem composta grande demais"),
  })
  .refine((d) => Boolean(d.imageUrl) || Boolean(d.tattooDataUrl), {
    message: "Informe a imagem da tatuagem.",
    path: ["imageUrl"],
  });

export type SaveTattooInput = z.infer<typeof saveTattooSchema>;
