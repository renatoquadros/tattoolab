/**
 * Decodifica uma imagem enviada pelo cliente como data URL (decalque de tatuagem).
 *
 * NÃO confiamos no tipo declarado pelo cliente: o formato real é detectado pelos
 * primeiros bytes (assinatura do arquivo). Só aceitamos PNG, JPEG e WEBP — nada
 * de SVG/HTML, que poderiam executar script quando servidos pela nossa origem.
 */

export const MAX_DECODED_BYTES = 10 * 1024 * 1024;

export type DecodedImage = { buffer: Buffer; ext: "png" | "jpg" | "webp" };

export function detectImageExt(buffer: Buffer): DecodedImage["ext"] | null {
  if (buffer.length >= 8 && buffer.subarray(0, 4).toString("hex") === "89504e47") return "png";
  if (buffer.length >= 3 && buffer.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export function decodeImageDataUrl(dataUrl: string): DecodedImage | null {
  const match = dataUrl.match(/^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;

  const buffer = Buffer.from(match[1], "base64");
  if (buffer.length === 0 || buffer.length > MAX_DECODED_BYTES) return null;

  const ext = detectImageExt(buffer);
  return ext ? { buffer, ext } : null;
}
