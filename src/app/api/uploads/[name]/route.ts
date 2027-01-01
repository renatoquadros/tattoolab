import { NextRequest, NextResponse } from "next/server";
import { readLocalFile } from "@/lib/storage";

// Serve os arquivos salvos em disco (modo sem Cloudinary). O nome é um UUID
// não adivinhável e validado por regex, o que também impede path traversal.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readLocalFile(name);
  if (!file) return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
