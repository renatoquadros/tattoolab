/**
 * Geometria do editor (palco) — funções puras, sem React nem Konva, para poderem ser testadas.
 *
 * O palco tem largura lógica fixa (480) e a ALTURA acompanha a proporção da foto enviada:
 * fotos de celular raramente são 4:5, e cortar a foto do corpo do usuário seria ruim.
 * Na tela o palco é reduzido (escala) para caber na largura E na altura da tela.
 */

export const STAGE_WIDTH = 480;
export const DEFAULT_STAGE_HEIGHT = 600;
export const MIN_STAGE_HEIGHT = 300;
export const MAX_STAGE_HEIGHT = 900;

/** Limites de tamanho da tatuagem (também usados pelo controle deslizante). */
export const MIN_SCALE = 0.2;
export const MAX_SCALE = 3.5;

/** No computador o palco não precisa passar disso (evita imagem gigante). */
const MAX_VIEW_SCALE = 1.2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function stageHeightForPhoto(photoWidth: number, photoHeight: number): number {
  if (!(photoWidth > 0) || !(photoHeight > 0)) return DEFAULT_STAGE_HEIGHT;
  return clamp(Math.round((STAGE_WIDTH * photoHeight) / photoWidth), MIN_STAGE_HEIGHT, MAX_STAGE_HEIGHT);
}

/** Escala de exibição: cabe na largura do contêiner e na altura máxima permitida. */
export function fitScale(containerWidth: number, stageHeight: number, maxHeight: number): number {
  const byWidth = containerWidth / STAGE_WIDTH;
  const byHeight = maxHeight > 0 ? maxHeight / stageHeight : byWidth;
  return clamp(Math.min(byWidth, byHeight), 0.2, MAX_VIEW_SCALE);
}

export function clampPointToStage(x: number, y: number, stageHeight: number) {
  return { x: clamp(x, 0, STAGE_WIDTH), y: clamp(y, 0, stageHeight) };
}

/** Normaliza um ângulo para o intervalo [-180, 180). */
export function normalizeDegrees(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

export interface PinchMetrics {
  /** Distância entre os dois dedos, em pixels da tela. */
  dist: number;
  /** Ângulo da reta entre os dedos, em graus. */
  angle: number;
}

export function touchMetrics(x1: number, y1: number, x2: number, y2: number): PinchMetrics {
  return { dist: Math.hypot(x2 - x1, y2 - y1), angle: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI };
}

/**
 * Gesto de pinça: afastar/aproximar os dedos muda o tamanho; girar os dedos gira a tatuagem.
 * Devolve a nova escala e rotação a partir das medidas anterior e atual.
 */
export function pinchStep(prev: PinchMetrics, cur: PinchMetrics, scale: number, rotation: number) {
  const ratio = prev.dist > 4 ? cur.dist / prev.dist : 1; // dedos quase juntos: ignora (evita divisão instável)
  const delta = normalizeDegrees(cur.angle - prev.angle); // menor giro entre os dois ângulos
  return {
    scale: clamp(scale * ratio, MIN_SCALE, MAX_SCALE),
    rotation: normalizeDegrees(rotation + delta),
  };
}
