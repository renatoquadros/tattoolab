import type { TattooImage, SearchParams } from "@/types";

const UNSPLASH_API = "https://api.unsplash.com";

interface UnsplashPhoto {
  id: string;
  description: string | null;
  alt_description: string | null;
  width: number;
  height: number;
  urls: { regular: string; full: string; thumb: string };
  user: { name: string; links: { html: string } };
}

interface UnsplashSearchResponse {
  total: number;
  results: UnsplashPhoto[];
}

export async function searchUnsplash(
  params: SearchParams
): Promise<{ images: TattooImage[]; total: number }> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) {
    console.warn("UNSPLASH_ACCESS_KEY ausente — pulando provider Unsplash");
    return { images: [], total: 0 };
  }

  const query = [params.query, "tattoo"].filter(Boolean).join(" ");
  const url = new URL(`${UNSPLASH_API}/search/photos`);
  url.searchParams.set("query", query);
  url.searchParams.set("page", String(params.page ?? 1));
  url.searchParams.set("per_page", String(params.perPage ?? 10));
  url.searchParams.set("orientation", "portrait");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Client-ID ${key}` },
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    console.error("Erro Unsplash:", res.status, await res.text());
    return { images: [], total: 0 };
  }

  const data: UnsplashSearchResponse = await res.json();

  return {
    total: data.total,
    images: data.results.map((photo) => normalizeUnsplash(photo, params)),
  };
}

function normalizeUnsplash(photo: UnsplashPhoto, params: SearchParams): TattooImage {
  return {
    id: `unsplash-${photo.id}`,
    sourceId: photo.id,
    provider: "unsplash",
    imageUrl: photo.urls.regular,
    fullUrl: photo.urls.full,
    thumbnailUrl: photo.urls.thumb,
    width: photo.width,
    height: photo.height,
    description: photo.description ?? photo.alt_description,
    authorName: photo.user.name,
    authorUrl: photo.user.links.html,
    category: params.category,
    style: params.style,
    art: params.art,
  };
}

export async function getUnsplashPhotoById(id: string): Promise<TattooImage | null> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return null;

  const res = await fetch(`${UNSPLASH_API}/photos/${id}`, {
    headers: { Authorization: `Client-ID ${key}` },
    next: { revalidate: 3600 },
  });

  if (!res.ok) return null;

  const photo: UnsplashPhoto = await res.json();
  return normalizeUnsplash(photo, {});
}

/**
 * Exigência do ToS do Unsplash: quando uma foto é efetivamente "usada"
 * (ex: usuário salva no perfil), é preciso disparar esse endpoint de
 * tracking de download. Chamar de forma "fire and forget" no momento do save.
 */
export async function triggerUnsplashDownload(photoId: string) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return;

  try {
    await fetch(`${UNSPLASH_API}/photos/${photoId}/download`, {
      headers: { Authorization: `Client-ID ${key}` },
    });
  } catch (err) {
    console.error("Falha ao registrar download no Unsplash:", err);
  }
}
