/**
 * Leitura de imagens enviadas pelo usuário (foto do corpo ou decalque de tatuagem).
 * Tudo acontece no navegador: a imagem é validada, reduzida e convertida em data URL.
 */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export class ImageFileError extends Error {}

interface ReadOptions {
  /** Maior lado, em pixels (reduz imagens enormes para não estourar memória). */
  maxSide: number;
  /**
   * true: gera PNG, preservando transparência (decalques com fundo transparente).
   * false: gera JPEG, bem menor (fotos).
   */
  keepAlpha: boolean;
}

export function readImageFile(file: File, { maxSide, keepAlpha }: ReadOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      return reject(new ImageFileError("Esse arquivo não é uma imagem. Envie um PNG, JPG ou WEBP."));
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return reject(new ImageFileError("A imagem é grande demais (máximo de 15 MB)."));
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!img.width || !img.height) {
        return reject(new ImageFileError("Não foi possível ler essa imagem."));
      }
      const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));

      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new ImageFileError("Seu navegador não conseguiu processar a imagem."));

      if (!keepAlpha) {
        // JPEG não tem transparência: fundo branco evita áreas pretas.
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(keepAlpha ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.92));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new ImageFileError("Não foi possível abrir essa imagem. Tente outro arquivo (PNG, JPG ou WEBP)."));
    };

    img.src = objectUrl;
  });
}

/** Decalques costumam ter transparência; fotos não. Mantém PNG quando o formato permite alfa. */
export function tattooKeepsAlpha(file: File): boolean {
  return /^image\/(png|webp|gif|svg\+xml)$/.test(file.type);
}
