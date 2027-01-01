/**
 * Relevância dos resultados.
 *
 * Por que isto existe: o Pixabay trata consultas com vários termos de forma
 * frouxa. Pedir "butterfly realistic colorful tattoo" devolve imagens que casam
 * com ALGUNS dos termos — inclusive sem nenhuma borboleta. Então consultamos só
 * pela palavra-chave e fazemos nós mesmos o filtro, usando as TAGS de cada imagem:
 *
 *   - palavra-chave: OBRIGATÓRIA (a imagem precisa ter a tag correspondente);
 *   - categoria/estilo/arte: refinam DENTRO dos resultados da palavra-chave;
 *   - se poucas imagens combinam com todos os filtros, mostramos as que mais
 *     combinam e avisamos (em vez de misturar coisas sem relação).
 */

export function stripDiacritics(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Variações de plural/singular de uma palavra (inglês e português simples). */
export function wordVariants(word: string): string[] {
  const w = stripDiacritics(word.toLowerCase());
  const out = new Set([w]);
  if (w.length > 4 && w.endsWith("ies")) out.add(`${w.slice(0, -3)}y`);
  if (w.length > 3 && w.endsWith("es")) out.add(w.slice(0, -2));
  if (w.length > 3 && w.endsWith("s")) out.add(w.slice(0, -1));
  return [...out];
}

function splitWords(text: string): string[] {
  return stripDiacritics(text.toLowerCase())
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Conjunto de palavras das tags (com variações de plural), pronto para consulta. */
export function buildTagSet(tags: string): Set<string> {
  const set = new Set<string>();
  for (const word of splitWords(tags)) {
    for (const v of wordVariants(word)) set.add(v);
  }
  return set;
}

/** Um termo (possivelmente com várias palavras) casa se TODAS as suas palavras estão nas tags. */
export function termMatches(tagSet: Set<string>, term: string): boolean {
  const words = splitWords(term);
  if (words.length === 0) return false;
  return words.every((word) => wordVariants(word).some((v) => tagSet.has(v)));
}

export interface KeywordToken {
  /** Formas aceitas para esta palavra (ex.: ["butterfly", "borboleta"]). Basta casar uma. */
  alts: string[];
}

export interface FilterGroup {
  id: string;
  /** Basta uma das dicas aparecer nas tags para a imagem "pertencer" ao filtro. */
  hints: readonly string[];
}

export interface RelevancePlan {
  keywords: KeywordToken[];
  filters: FilterGroup[];
}

export interface RankOptions {
  /** Mínimo de resultados "estritos" (todos os filtros) para esconder os demais. */
  minStrict?: number;
}

export interface RankResult<T> {
  items: T[];
  /** Quantas imagens casaram com a palavra-chave. */
  keywordMatches: number;
  /** Quantas casaram com palavra-chave E todos os filtros. */
  strictMatches: number;
  /** Verdadeiro se tivemos que afrouxar os filtros por falta de resultados. */
  relaxedFilters: boolean;
}

interface Annotated<T> {
  item: T;
  index: number;
  keywordOk: boolean;
  isTattoo: boolean;
  filterMatches: number;
}

/**
 * Filtra e ordena. Mantém a ordem original (popularidade do Pixabay) como
 * critério de desempate.
 */
export function rankHits<T extends { tags: string }>(
  hits: T[],
  plan: RelevancePlan,
  { minStrict = 4 }: RankOptions = {}
): RankResult<T> {
  const annotated: Annotated<T>[] = hits.map((item, index) => {
    const tagSet = buildTagSet(item.tags);
    const keywordOk = plan.keywords.every((k) => k.alts.some((alt) => termMatches(tagSet, alt)));
    const filterMatches = plan.filters.filter((f) => f.hints.some((h) => termMatches(tagSet, h))).length;
    return { item, index, keywordOk, isTattoo: tagSet.has("tattoo"), filterMatches };
  });

  const hasKeywords = plan.keywords.length > 0;
  const totalFilters = plan.filters.length;

  const byKeyword = hasKeywords ? annotated.filter((a) => a.keywordOk) : annotated;
  const keywordMatches = byKeyword.length;

  const order = (a: Annotated<T>, b: Annotated<T>) =>
    b.filterMatches - a.filterMatches || Number(b.isTattoo) - Number(a.isTattoo) || a.index - b.index;

  if (totalFilters === 0) {
    const items = [...byKeyword].sort(order).map((a) => a.item);
    return { items, keywordMatches, strictMatches: items.length, relaxedFilters: false };
  }

  const strict = byKeyword.filter((a) => a.filterMatches === totalFilters);
  if (strict.length >= minStrict) {
    return {
      items: strict.sort(order).map((a) => a.item),
      keywordMatches,
      strictMatches: strict.length,
      relaxedFilters: false,
    };
  }

  // Poucos resultados "perfeitos": mostra os que mais combinam. Sem palavra-chave,
  // descarta o que não casou com nenhum filtro (se houver alternativa).
  let pool = byKeyword;
  if (!hasKeywords) {
    const any = byKeyword.filter((a) => a.filterMatches > 0);
    if (any.length > 0) pool = any;
  }
  return {
    items: [...pool].sort(order).map((a) => a.item),
    keywordMatches,
    strictMatches: strict.length,
    relaxedFilters: true,
  };
}
