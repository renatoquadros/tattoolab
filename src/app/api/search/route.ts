import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aggregateSearch, getRandomByCategory } from "@/lib/image-providers";

const searchQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.string().max(40).optional(),
  style: z.string().max(40).optional(),
  art: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).max(20).default(1),
  // z.coerce.boolean() trataria a string "false" como true; por isso comparamos o texto.
  random: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parsed = searchQuerySchema.safeParse(Object.fromEntries(searchParams));

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parâmetros inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { q, category, style, art, page, random } = parsed.data;

  if (!q && !category && !style && !art) {
    return NextResponse.json({ error: "Informe ao menos uma busca ou filtro" }, { status: 400 });
  }

  if (random) {
    const result = await getRandomByCategory({ query: q, category, style, art }, 5);
    // Resultado aleatório nunca deve ser cacheado pelo navegador/CDN.
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  }

  const result = await aggregateSearch({ query: q, category, style, art, page, perPage: 12 });
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" },
  });
}
