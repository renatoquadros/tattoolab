import type { TattooImage, SearchParams } from "@/types";

const PEXELS_API = "https://api.pexels.com/v1";

interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  photographer: string;
  photographer_url: string;
  alt: string;
  src: { large: string; original: string; medium: string };
}

interface PexelsSearchResponse {
  total_results: number;
  photos: PexelsPhoto[];
}

export async function searchPexels(
  params: SearchParams
): Promise<{ images: TattooImage[]; total: number }> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) {
    console.warn("PEXELS_API_KEY ausente — pulando provider Pexels");
    return { images: [], total: 0 };
  }

  const query = [params.query, "tattoo"].filter(Boolean).join(" ");
  const url = new URL(`${PEXELS_API}/search`);
  url.searchParams.set("query", query);
  url.searchParams.set("page", String(params.page ?? 1));
  url.searchParams.set("per_page", String(params.perPage ?? 10));

  const res = await fetch(url.toString(), {
    headers: { Authorization: key },
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    console.error("Erro Pexels:", res.status, await res.text());
    return { images: [], total: 0 };
  }

  const data: PexelsSearchResponse = await res.json();

  return {
    total: data.total_results,
    images: data.photos.map((photo) => normalizePexels(photo, params)),
  };
}

export async function getPexelsPhotoById(id: string): Promise<TattooImage | null> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return null;

  const res = await fetch(`${PEXELS_API}/photos/${id}`, {
    headers: { Authorization: key },
    next: { revalidate: 3600 },
  });

  if (!res.ok) return null;

  const photo: PexelsPhoto = await res.json();
  return normalizePexels(photo, {});
}

function normalizePexels(photo: PexelsPhoto, params: SearchParams): TattooImage {
  return {
    id: `pexels-${photo.id}`,
    sourceId: String(photo.id),
    provider: "pexels",
    imageUrl: photo.src.large,
    fullUrl: photo.src.original,
    thumbnailUrl: photo.src.medium,
    width: photo.width,
    height: photo.height,
    description: photo.alt || null,
    authorName: photo.photographer,
    authorUrl: photo.photographer_url,
    category: params.category,
    style: params.style,
    art: params.art,
  };
}
