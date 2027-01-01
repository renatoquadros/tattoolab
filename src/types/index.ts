export type ImageProvider = "pixabay" | "curated" | "unsplash" | "pexels" | "upload";

export interface TattooImage {
  id: string;
  sourceId: string;
  provider: ImageProvider;
  /** Versão média, usada na grade de resultados. */
  imageUrl: string;
  /** Versão de alta resolução, usada no teste virtual e ao salvar. */
  fullUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  description: string | null;
  authorName: string | null;
  authorUrl: string | null;
  /** Página da imagem na fonte original (para crédito). */
  sourceUrl?: string;
  category?: string;
  style?: string;
  art?: string;
}

export interface SearchParams {
  query?: string;
  category?: string;
  style?: string;
  art?: string;
  page?: number;
  perPage?: number;
}

export interface SearchResult {
  images: TattooImage[];
  totalResults: number;
  page: number;
  /** Avisos para a UI: chave de API ausente, busca ampliada, etc. */
  warnings?: string[];
}

/** Ajuste da tatuagem ao relevo do corpo (ver lib/warp). */
export interface TattooWarp {
  /** 0 = plana; 1 = enrolada ~83° para cada lado (como num braço visto de frente). */
  curvature: number;
  /** Direção do eixo do membro, em graus (-90..90), no sentido da rotação da tatuagem. 0 = vertical. */
  axis: number;
  /** Deslocamentos manuais dos 25 pontos de controle (x,y por ponto, fração do tamanho). Tamanho 50. */
  mesh: number[];
}

export interface TattooTransform {
  /** Centro da tatuagem, em coordenadas lógicas do palco (largura 480; altura segue a foto). */
  x: number;
  y: number;
  /** Fator de escala (sempre positivo). */
  scale: number;
  /** Graus. */
  rotation: number;
  /** Espelhamento horizontal. */
  flipped: boolean;
  /** Opacidade da tatuagem: 1 = opaca, valores menores = mais transparente. */
  opacity: number;
}
