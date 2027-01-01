/**
 * Download seguro de imagens remotas.
 *
 * Usado pelo proxy de imagens (para o canvas do try-on não ficar "tainted"
 * por CORS) e ao salvar uma tatuagem (copiamos o arquivo para o nosso
 * armazenamento). Como o servidor faz a requisição a partir de uma URL
 * recebida do cliente, só aceitamos domínios explicitamente permitidos
 * (evita SSRF) e validamos tipo e tamanho do conteúdo.
 */

const ALLOWED_HOSTS = ["pixabay.com", "res.cloudinary.com", "images.unsplash.com", "images.pexels.com"];

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 12_000;

export class SafeFetchError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function isAllowedRemoteUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export interface FetchedImage {
  buffer: Buffer;
  contentType: string;
  ext: string;
}

export async function safeFetchImage(rawUrl: string): Promise<FetchedImage> {
  let current = rawUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedRemoteUrl(current)) {
      throw new SafeFetchError("Origem de imagem não permitida.", 400);
    }

    const res = await fetch(current, {
      redirect: "manual", // cada redirecionamento é revalidado contra a lista de domínios
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "TattooLab/1.0", Accept: "image/*" },
    }).catch(() => {
      throw new SafeFetchError("Não foi possível baixar a imagem.", 502);
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new SafeFetchError("Redirecionamento inválido.", 502);
      current = new URL(location, current).toString();
      continue;
    }

    if (!res.ok) throw new SafeFetchError(`A origem respondeu ${res.status}.`, 502);

    const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const ext = ALLOWED_TYPES[contentType];
    if (!ext) throw new SafeFetchError("Tipo de arquivo não suportado.", 415);

    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_IMAGE_BYTES) throw new SafeFetchError("Imagem grande demais.", 413);

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > MAX_IMAGE_BYTES) throw new SafeFetchError("Imagem grande demais.", 413);

    return { buffer, contentType, ext };
  }

  throw new SafeFetchError("Redirecionamentos demais.", 508);
}
