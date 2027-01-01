import { searchPixabay, getPixabayById } from "./pixabay";
import { searchCurated, getCuratedById, getRandomByCategory as getRandomCurated } from "./curated";
import { getUnsplashPhotoById } from "./unsplash";
import { getPexelsPhotoById } from "./pexels";
import type { SearchParams, SearchResult, TattooImage } from "@/types";

/**
 * Resolve uma única imagem a partir do id combinado "provider-sourceId"
 * usado em /try-on/[imageId]. Unsplash/Pexels continuam resolvíveis só para
 * não quebrar itens antigos; eles não participam mais da busca (são bancos
 * de fotos, e o produto precisa dos desenhos das tatuagens).
 */
export async function getImageById(compositeId: string): Promise<TattooImage | null> {
  const [provider, ...rest] = compositeId.split("-");
  const sourceId = rest.join("-");
  if (!sourceId) return null;

  switch (provider) {
    case "pixabay":
      return getPixabayById(sourceId);
    case "curated":
      return safe(() => getCuratedById(sourceId), null);
    case "unsplash":
      return getUnsplashPhotoById(sourceId);
    case "pexels":
      return getPexelsPhotoById(sourceId);
    default:
      return null;
  }
}

/** Executa e engole erros (ex.: tabela curated_tattoos inexistente). */
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error("Provider opcional falhou (ignorado):", err);
    return fallback;
  }
}

export async function aggregateSearch(params: SearchParams): Promise<SearchResult> {
  const [pixabay, curated] = await Promise.all([
    searchPixabay(params),
    safe(() => searchCurated({ ...params, perPage: 6 }), { images: [] as TattooImage[], total: 0 }),
  ]);

  const images = dedupeByUrl([...curated.images, ...pixabay.images]);

  return {
    images,
    totalResults: pixabay.total + curated.total,
    page: params.page ?? 1,
    warnings: pixabay.warnings,
  };
}

/**
 * "Exibir aleatoriamente 5 imagens da categoria": busca um grupo grande
 * (cacheado 24h pela API) e sorteia daqui — assim "Ver outras" muda o
 * resultado sem gastar uma requisição nova a cada clique.
 */
export async function getRandomByCategory(
  params: SearchParams,
  count = 5
): Promise<SearchResult> {
  const category = params.category;
  const [pixabay, curated] = await Promise.all([
    searchPixabay({ ...params, page: 1, perPage: 50 }),
    category
      ? safe(() => getRandomCurated(category, count), [] as TattooImage[])
      : Promise.resolve([] as TattooImage[]),
  ]);

  const pool = dedupeByUrl([...curated, ...pixabay.images]);
  const picked = shuffle(pool).slice(0, count);

  return {
    images: picked,
    totalResults: pool.length,
    page: 1,
    warnings: pixabay.warnings,
  };
}

function dedupeByUrl(images: TattooImage[]): TattooImage[] {
  const seen = new Set<string>();
  return images.filter((img) => {
    if (seen.has(img.imageUrl)) return false;
    seen.add(img.imageUrl);
    return true;
  });
}

/** Fisher–Yates; devolve uma cópia. */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
