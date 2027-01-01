import type { SearchParams, TattooImage } from "@/types";
import { buildSearchPlan } from "@/lib/search-terms";
import { rankHits } from "@/lib/relevance";

/**
 * Pixabay — https://pixabay.com/api/docs/
 *
 * Por que Pixabay e não Unsplash/Pexels? Estes dois são bancos de FOTOS:
 * buscar "dragon tattoo" ali devolve fotos de pessoas tatuadas e de
 * tatuadores trabalhando. O Pixabay permite filtrar por `vector` e
 * `illustration`, que são os DESENHOS das tatuagens (flash, tribais,
 * mandalas, linework...), em geral sobre fundo branco — o que funciona
 * bem para sobrepor no corpo.
 *
 * Regras da API que respeitamos:
 *  - Resultados em cache por 24h (revalidate: 86400).
 *  - As URLs devolvidas são para exibição temporária; ao SALVAR no perfil
 *    copiamos a imagem para o nosso armazenamento (ver /api/save-tattoo).
 */

const PIXABAY_API = "https://pixabay.com/api/";

interface PixabayHit {
  id: number;
  pageURL: string;
  tags: string;
  previewURL: string;
  webformatURL: string;
  webformatWidth: number;
  webformatHeight: number;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  user_id: number;
}

interface PixabayResponse {
  total: number;
  totalHits: number;
  hits: PixabayHit[];
}

export interface ProviderResult {
  images: TattooImage[];
  total: number;
  warnings: string[];
}

export const MISSING_KEY_WARNING =
  "A busca de imagens ainda não está configurada: adicione PIXABAY_API_KEY no arquivo .env (chave gratuita em pixabay.com/api/docs) e reinicie o servidor.";

type PixabayImageType = "vector" | "illustration";

async function fetchPixabay(
  key: string,
  q: string,
  lang: "en" | "pt",
  imageType: PixabayImageType,
  page: number,
  perPage: number
): Promise<PixabayResponse | { error: string }> {
  const url = new URL(PIXABAY_API);
  url.searchParams.set("key", key);
  url.searchParams.set("q", q);
  url.searchParams.set("lang", lang);
  url.searchParams.set("image_type", imageType);
  url.searchParams.set("safesearch", "true");
  url.searchParams.set("order", "popular");
  url.searchParams.set("page", String(page));
  url.searchParams.set("per_page", String(Math.min(Math.max(perPage, 3), 200)));

  try {
    const res = await fetch(url.toString(), { next: { revalidate: 86400 } });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      // Pixabay devolve 400 quando "page" excede o total — não é erro real.
      if (res.status === 400 && /out of valid range/i.test(body)) {
        return { total: 0, totalHits: 0, hits: [] };
      }
      if (res.status === 429) return { error: "Limite de requisições do Pixabay atingido. Aguarde um minuto." };
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        return { error: "O Pixabay recusou a chave de API. Confira PIXABAY_API_KEY no .env." };
      }
      return { error: `Pixabay respondeu com erro ${res.status}.` };
    }
    return (await res.json()) as PixabayResponse;
  } catch (err) {
    console.error("Falha ao consultar o Pixabay:", err);
    return { error: "Não foi possível falar com o Pixabay (rede indisponível?)." };
  }
}

/** Tamanho do grupo pedido por tipo (máximo da API). O filtro de relevância roda sobre ele. */
const POOL_SIZE = 200;

/**
 * Busca vetores + ilustrações em paralelo, filtra pela RELEVÂNCIA (palavra-chave
 * obrigatória nas tags; categoria/estilo/arte refinam) e pagina o resultado.
 */
export async function searchPixabay(params: SearchParams): Promise<ProviderResult> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) {
    return { images: [], total: 0, warnings: [MISSING_KEY_WARNING] };
  }

  const plan = buildSearchPlan(params);
  if (plan.attempts.length === 0) return { images: [], total: 0, warnings: [] };

  const page = Math.max(1, params.page ?? 1);
  const perPage = params.perPage ?? 12;

  for (const attempt of plan.attempts) {
    const [vectors, illustrations] = await Promise.all([
      fetchPixabay(key, attempt.q, attempt.lang, "vector", 1, POOL_SIZE),
      fetchPixabay(key, attempt.q, attempt.lang, "illustration", 1, POOL_SIZE),
    ]);

    // Se os dois falharem com erro de verdade, avisa e para (tentar de novo não ajuda).
    if ("error" in vectors && "error" in illustrations) {
      return { images: [], total: 0, warnings: [vectors.error] };
    }

    const vHits = "hits" in vectors ? vectors.hits : [];
    const iHits = "hits" in illustrations ? illustrations.hits : [];
    const pool = dedupeById(interleave(vHits, iHits));
    if (pool.length === 0) continue;

    const ranked = rankHits(pool, plan);
    if (ranked.items.length === 0) continue; // nenhuma imagem tinha a palavra-chave: tenta a próxima consulta

    const warnings: string[] = [];
    if (ranked.relaxedFilters) {
      warnings.push(
        plan.keywords.length > 0
          ? "Poucos desenhos combinam com todos os filtros escolhidos. Mostrei os que mais combinam, sempre dentro da sua palavra-chave."
          : "Poucos desenhos combinam com todos os filtros escolhidos. Mostrei os que mais se aproximam."
      );
    }

    const start = (page - 1) * perPage;
    return {
      images: ranked.items.slice(start, start + perPage).map((hit) => normalize(hit, params)),
      total: ranked.items.length,
      warnings,
    };
  }

  const warnings =
    plan.keywords.length > 0
      ? [
          `Não encontrei desenhos de “${plan.userText}”. Tente uma palavra mais simples e no singular (ex.: dragão, rosa, caveira, borboleta).`,
        ]
      : [];
  return { images: [], total: 0, warnings };
}

export async function getPixabayById(id: string): Promise<TattooImage | null> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key || !/^\d+$/.test(id)) return null;

  const url = new URL(PIXABAY_API);
  url.searchParams.set("key", key);
  url.searchParams.set("id", id);

  try {
    const res = await fetch(url.toString(), { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const data = (await res.json()) as PixabayResponse;
    const hit = data.hits?.[0];
    return hit ? normalize(hit, {}) : null;
  } catch {
    return null;
  }
}

function dedupeById(hits: PixabayHit[]): PixabayHit[] {
  const seen = new Set<number>();
  return hits.filter((h) => (seen.has(h.id) ? false : (seen.add(h.id), true)));
}

function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}

function normalize(hit: PixabayHit, params: SearchParams): TattooImage {
  return {
    id: `pixabay-${hit.id}`,
    sourceId: String(hit.id),
    provider: "pixabay",
    imageUrl: hit.webformatURL,
    fullUrl: hit.largeImageURL || hit.webformatURL,
    thumbnailUrl: hit.previewURL || hit.webformatURL,
    width: hit.imageWidth,
    height: hit.imageHeight,
    description: hit.tags || null,
    authorName: hit.user,
    authorUrl: `https://pixabay.com/users/${encodeURIComponent(hit.user)}-${hit.user_id}/`,
    sourceUrl: hit.pageURL,
    category: params.category,
    style: params.style,
    art: params.art,
  };
}
