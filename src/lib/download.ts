/** Caminho para carregar uma imagem de forma que o canvas não fique "tainted". */
export function toProxyUrl(url: string): string {
  if (url.startsWith("/") || url.startsWith("data:") || url.startsWith("blob:")) return url;
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

function clickDownload(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  clickDownload(dataUrl, filename);
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Baixa uma imagem (remota ou nossa) como arquivo, sem abrir outra aba. */
export async function downloadFromUrl(url: string, baseName: string): Promise<void> {
  const res = await fetch(toProxyUrl(url));
  if (!res.ok) throw new Error("Falha ao baixar a imagem");
  const blob = await res.blob();
  const ext = EXT_BY_TYPE[blob.type] ?? "png";
  const objectUrl = URL.createObjectURL(blob);
  try {
    clickDownload(objectUrl, `${baseName}.${ext}`);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  }
}
