import { getCategoryBySlug } from "@/constants/categories";
import { getArtByValue, getStyleByValue } from "@/constants/styles";
import { stripDiacritics, type FilterGroup, type KeywordToken } from "@/lib/relevance";
import type { SearchParams } from "@/types";

export { stripDiacritics };

/**
 * Os bancos de imagens têm muito mais conteúdo em inglês. Este dicionário
 * cobre os motivos de tatuagem mais buscados; palavras fora dele são
 * mantidas como o usuário digitou (e há um fallback de busca em português).
 * Chaves sempre sem acento e em minúsculas.
 */
const PT_TO_EN: Record<string, string> = {
  dragao: "dragon", rosa: "rose", rosas: "roses", leao: "lion", lobo: "wolf",
  caveira: "skull", cranio: "skull", coruja: "owl", aguia: "eagle",
  tigre: "tiger", cobra: "snake", serpente: "snake", fenix: "phoenix",
  borboleta: "butterfly", flor: "flower", flores: "flowers", lirio: "lily",
  lotus: "lotus", mandala: "mandala", geometria: "geometric", geometrico: "geometric",
  geometrica: "geometric", minimalista: "minimalist", tribal: "tribal", maori: "maori",
  samoano: "samoan", japones: "japanese", japonesa: "japanese", oriental: "oriental",
  carpa: "koi", onda: "wave", ondas: "waves", mar: "sea", oceano: "ocean",
  lua: "moon", sol: "sun", estrela: "star", estrelas: "stars", coracao: "heart",
  anjo: "angel", demonio: "demon", cruz: "cross", ancora: "anchor",
  bussola: "compass", ave: "bird", passaro: "bird", gato: "cat", cachorro: "dog",
  cao: "dog", cavalo: "horse", urso: "bear", raposa: "fox", elefante: "elephant",
  polvo: "octopus", tubarao: "shark", baleia: "whale", peixe: "fish", folha: "leaf",
  folhas: "leaves", arvore: "tree", montanha: "mountain", floresta: "forest",
  relogio: "clock", chave: "key", adaga: "dagger", espada: "sword", flecha: "arrow",
  pena: "feather", penas: "feathers", asa: "wing", asas: "wings", olho: "eye",
  mao: "hand", rosto: "face", mulher: "woman", guerreiro: "warrior", viking: "viking",
  celta: "celtic", nordico: "nordic", runa: "rune", runas: "runes", letra: "lettering",
  letras: "lettering", frase: "lettering", palavra: "lettering", romano: "roman",
  robo: "robot", futurista: "futuristic", abstrato: "abstract", abstrata: "abstract",
  linha: "line", ponto: "dot", pontilhismo: "dotwork", ornamental: "ornamental",
  retrato: "portrait", realismo: "realistic", realista: "realistic",
  aquarela: "watercolor", colorida: "colorful", colorido: "colorful",
  preto: "black", branco: "white", cinza: "gray", tatuagem: "tattoo", tatuagens: "tattoo",
  tattoo: "tattoo", tattoos: "tattoo", sereia: "mermaid", unicornio: "unicorn",
  pantera: "panther", panda: "panda", macaco: "monkey", aranha: "spider",
  escorpiao: "scorpion", abelha: "bee", cervo: "deer", veado: "deer", sapo: "frog",
  tartaruga: "turtle", golfinho: "dolphin", naipe: "card", dado: "dice",
  musica: "music", nota: "note", livro: "book", chama: "flame", fogo: "fire",
  raio: "lightning", nuvem: "cloud", infinito: "infinity", triangulo: "triangle",
  circulo: "circle", hexagono: "hexagon", cubo: "cube", labirinto: "maze",
  aztec: "aztec", asteca: "aztec", egipcio: "egyptian", egito: "egypt",
};

const TATTOO_WORDS = new Set(["tattoo", "tattoos", "tatuagem", "tatuagens", "tatoo", "tatuar"]);

/** Palavras sem valor de busca (artigos, preposições...). */
const STOPWORDS = new Set([
  "de", "da", "do", "das", "dos", "com", "sem", "e", "em", "para", "por", "a", "o", "as", "os",
  "um", "uma", "uns", "umas", "no", "na", "nos", "nas", "the", "of", "and", "with", "a", "an",
]);

export interface QueryAttempt {
  q: string;
  lang: "en" | "pt";
}

export interface SearchPlan {
  /** Consultas ao Pixabay, da mais provável para a menos provável. */
  attempts: QueryAttempt[];
  /** Palavras que a imagem PRECISA ter nas tags. */
  keywords: KeywordToken[];
  /** Categoria/estilo/arte: refinam dentro das palavras-chave. */
  filters: FilterGroup[];
  /** O que o usuário digitou, para mensagens. */
  userText: string;
}

function tokenize(input: string): string[] {
  return stripDiacritics(input.toLowerCase())
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Igual a tokenize, mas mantém acentos (para consultar o índice em português). */
function tokenizeKeepAccents(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function isMeaningful(token: string): boolean {
  return !STOPWORDS.has(token) && !TATTOO_WORDS.has(token);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function toQuery(words: string[]): string {
  return words.join(" ").slice(0, 100); // limite do Pixabay
}

/**
 * Monta o plano de busca.
 *
 * Regra de ouro: a CONSULTA ao Pixabay usa só a palavra-chave (+ "tattoo").
 * Categoria/estilo/arte NÃO entram na consulta — entram como filtros sobre as
 * tags (ver relevance.ts). Misturar tudo na consulta era o que fazia aparecer
 * imagens sem relação com a palavra digitada.
 */
export function buildSearchPlan(params: SearchParams): SearchPlan {
  const userText = (params.query ?? "").trim();
  const category = params.category ? getCategoryBySlug(params.category) : undefined;
  const style = params.style ? getStyleByValue(params.style) : undefined;
  const art = params.art ? getArtByValue(params.art) : undefined;

  const tokens = tokenize(userText).filter(isMeaningful);
  const accented = tokenizeKeepAccents(userText).filter(
    (t) => !STOPWORDS.has(t) && !TATTOO_WORDS.has(stripDiacritics(t))
  );

  const keywords: KeywordToken[] = tokens.map((t) => {
    const en = PT_TO_EN[t];
    return { alts: unique([en ?? t, t]) };
  });

  const filters: FilterGroup[] = [];
  if (category) filters.push({ id: `categoria:${category.slug}`, hints: category.hints });
  if (style) filters.push({ id: `estilo:${style.value}`, hints: style.hints });
  if (art) filters.push({ id: `arte:${art.value}`, hints: art.hints });

  const attempts: QueryAttempt[] = [];
  const push = (words: string[], lang: "en" | "pt") => {
    const q = toQuery(words);
    if (q && !attempts.some((a) => a.q === q && a.lang === lang)) attempts.push({ q, lang });
  };

  if (tokens.length > 0) {
    const english = tokens.flatMap((t) => (PT_TO_EN[t] ?? t).split(" "));
    push([...unique(english), "tattoo"], "en");

    const translatedAll = tokens.every((t) => PT_TO_EN[t] && PT_TO_EN[t] !== t);
    const hadAccent = userText !== stripDiacritics(userText);
    // Palavra fora do dicionário (ou com acento): também tenta o índice em português.
    if (!translatedAll || hadAccent) push([...accented, "tatuagem"], "pt");
  } else {
    // Sem palavra-chave: usa o termo do filtro mais forte como consulta.
    if (category) push(category.searchTerm.split(" "), "en");
    else if (style) push([...style.term.split(" "), "tattoo"], "en");
    else if (art) push([...art.term.split(" "), "tattoo"], "en");
  }

  return { attempts, keywords, filters, userText };
}
