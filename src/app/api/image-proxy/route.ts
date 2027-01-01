import { NextRequest, NextResponse } from "next/server";
import { SafeFetchError, safeFetchImage } from "@/lib/safe-fetch";

/**
 * Entrega imagens externas pela nossa própria origem. Sem isso, o canvas do
 * try-on fica "contaminado" (tainted) pelo CORS e é impossível gerar o PNG do
 * teste no corpo para salvar ou baixar.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url).searchParams.get("url");
  if (!url) return NextResponse.json({ error: "Parâmetro url ausente" }, { status: 400 });

  try {
    const { buffer, contentType } = await safeFetchImage(url);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof SafeFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Erro no image-proxy:", err);
    return NextResponse.json({ error: "Erro ao buscar a imagem" }, { status: 502 });
  }
}
