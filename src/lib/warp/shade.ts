/**
 * Como a pele aparece ATRAVÉS da tinta (matemática pura sobre arrays de pixels).
 *
 * "Multiply" simples (foto × tinta) deixa a tinta preta 100% preta e chapada: some a textura e o
 * brilho da pele, e o resultado parece um adesivo. Uma tatuagem real:
 *   - nunca é preta pura: a tinta está SOB a pele e a cor sobe um pouco (piso levemente azulado);
 *   - deixa os poros e as irregularidades da pele aparecerem por cima;
 *   - deixa os brilhos (luz refletida na pele) aparecerem sobre a tinta.
 *
 * Modelo, por pixel (alfa = alfa da tinta × opacidade; `skin` = intensidade do realismo, 0..1):
 *   tinta'  = piso·skin + (1 − piso·skin) · tinta            (tinta nunca chega a 0)
 *   saída   = foto · (1 − alfa·(1 − tinta')) + skin·alfa·densidade·detalhe·ganho
 * onde `detalhe` = luminosidade da foto − luminosidade local média (poros/brilho), densidade = quão
 * escura é a tinta. Com skin = 0 isso é exatamente o "multiply" simples.
 */
import type { Pixels, RasterResult } from "@/lib/warp/raster";

/** Piso por canal (R,G,B): o preto vira um cinza levemente azulado/esverdeado, como sob a pele. */
export const INK_FLOOR = [0.08, 0.095, 0.125] as const;
/** Quanto do brilho positivo (reflexo) e do detalhe negativo (poros/sombras) reaparece sobre a tinta escura. */
export const GAIN_SHEEN = 0.9;
export const GAIN_PORES = 0.5;

/** Retângulo de pixels pronto para ser colado sobre a foto (alfa 255 onde há resultado, 0 fora). */
export interface Layer {
  x: number;
  y: number;
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function lumaOf(photo: Pixels): Float32Array {
  const n = photo.width * photo.height;
  const out = new Float32Array(n);
  const d = photo.data;
  for (let i = 0, k = 0; i < n; i++, k += 4) out[i] = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
  return out;
}

/** Desfoque de caixa separável (média móvel), repetido `passes` vezes ≈ gaussiano. Bordas repetidas. */
export function boxBlur(src: Float32Array, w: number, h: number, radius: number, passes = 3): Float32Array {
  const r = Math.max(0, Math.floor(radius));
  if (r === 0) return Float32Array.from(src);
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  const win = 2 * r + 1;
  for (let pass = 0; pass < passes; pass++) {
    // horizontal: a -> b
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[row + Math.min(w - 1, Math.max(0, k))];
      for (let x = 0; x < w; x++) {
        b[row + x] = sum / win;
        sum += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    // vertical: b -> a
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += b[Math.min(h - 1, Math.max(0, k)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum / win;
        sum += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
}

/** Detalhe local da pele: luminosidade menos a média da vizinhança. Positivo = brilho/reflexo; negativo = poro/sombra. */
export function detailMap(photo: Pixels): Float32Array {
  const luma = lumaOf(photo);
  // ~6% do lado menor: captura o reflexo LARGO da pele (o brilho que passa sobre tinta escura), além dos
  // poros. Testado visualmente: 1,5% quase não mostra o brilho; 12% deixa a tinta preta "lavada".
  const radius = Math.max(3, Math.min(72, Math.round(Math.min(photo.width, photo.height) * 0.06)));
  const mean = boxBlur(luma, photo.width, photo.height, radius);
  const out = new Float32Array(luma.length);
  for (let i = 0; i < out.length; i++) out[i] = luma[i] - mean[i];
  return out;
}

export interface InkLook {
  /** 0..1: 1 = tinta na força total; menor = mais transparente. */
  opacity: number;
  /** 0..1: realismo da pele. 0 = multiply simples (chapado). */
  skin: number;
}

/** Aplica a tinta rasterizada sobre a foto, no retângulo coberto, e devolve o resultado como camada. */
export function blendInk(photo: Pixels, detail: Float32Array, ink: RasterResult, look: InkLook): Layer {
  const { width: bw, height: bh, originX, originY, pixels, covered } = ink;
  const data = new Uint8ClampedArray(bw * bh * 4);
  const pd = photo.data;
  const skin = clamp01(look.skin);
  const opacity = clamp01(look.opacity);
  const fr = INK_FLOOR[0] * skin, fg = INK_FLOOR[1] * skin, fb = INK_FLOOR[2] * skin;

  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const o = y * bw + x;
      if (!covered[o]) continue; // alfa 0: aparece a foto
      const q = o * 4;
      const pi = (originY + y) * photo.width + (originX + x);
      const pk = pi * 4;
      const pr = pd[pk] / 255, pg = pd[pk + 1] / 255, pb = pd[pk + 2] / 255;
      const a = (pixels[q + 3] / 255) * opacity;

      let r = pr, g = pg, b = pb;
      if (a > 0.002) {
        const ir = fr + (1 - fr) * (pixels[q] / 255);
        const ig = fg + (1 - fg) * (pixels[q + 1] / 255);
        const ib = fb + (1 - fb) * (pixels[q + 2] / 255);
        const density = 1 - (0.299 * ir + 0.587 * ig + 0.114 * ib);
        const d = detail[pi];
        const lift = skin * a * density * (d > 0 ? GAIN_SHEEN * d : GAIN_PORES * d);
        r = clamp01(pr * (1 - a * (1 - ir)) + lift);
        g = clamp01(pg * (1 - a * (1 - ig)) + lift);
        b = clamp01(pb * (1 - a * (1 - ib)) + lift);
      }
      data[q] = r * 255 + 0.5;
      data[q + 1] = g * 255 + 0.5;
      data[q + 2] = b * 255 + 0.5;
      data[q + 3] = 255;
    }
  }
  return { x: originX, y: originY, width: bw, height: bh, data };
}
