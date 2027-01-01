/**
 * Rasterização da malha deformada (matemática pura sobre arrays de pixels, sem DOM).
 *
 * Para cada triângulo da malha, preenchemos os pixels de destino e buscamos a cor correspondente na
 * imagem original (interpolação bilinear). Quando o desenho é comprimido (bordas do cilindro, encolher
 * a tatuagem), usamos uma versão reduzida da imagem (mipmap) para não serrilhar.
 */
import type { Mesh } from "@/lib/warp/mesh";

/** Pixels RGBA com alfa NÃO pré-multiplicado (o mesmo formato do ImageData do navegador). */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Transformação afim: x' = a·x + c·y + e ; y' = b·x + d·y + f. */
export interface Affine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export function applyAffine(m: Affine, x: number, y: number) {
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
}

/** Reduz à metade com média PRÉ-MULTIPLICADA (evita a "borda escura" em pixels transparentes). */
export function downscaleHalf(src: Pixels): Pixels {
  const w = Math.max(1, src.width >> 1);
  const h = Math.max(1, src.height >> 1);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(src.width - 1, x * 2 + dx);
          const sy = Math.min(src.height - 1, y * 2 + dy);
          const i = (sy * src.width + sx) * 4;
          const pa = src.data[i + 3];
          r += src.data[i] * pa;
          g += src.data[i + 1] * pa;
          b += src.data[i + 2] * pa;
          a += pa;
          n++;
        }
      }
      const o = (y * w + x) * 4;
      if (a > 0) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
      }
      out[o + 3] = a / n;
    }
  }
  return { width: w, height: h, data: out };
}

/** Cadeia de mipmaps: [original, 1/2, 1/4, ...] até o lado maior chegar a `minSide`. */
export function buildMipChain(tex: Pixels, minSide = 16): Pixels[] {
  const chain = [tex];
  let cur = tex;
  while (Math.max(cur.width, cur.height) > minSide) {
    cur = downscaleHalf(cur);
    chain.push(cur);
  }
  return chain;
}

/** Menor nível cujo lado maior ainda é >= `neededSide` (resolução suficiente para o tamanho na tela). */
export function pickMip(chain: Pixels[], neededSide: number): Pixels {
  let best = chain[0];
  for (const level of chain) {
    if (Math.max(level.width, level.height) >= neededSide) best = level;
    else break;
  }
  return best;
}

export interface RasterResult {
  /** Origem (canto superior esquerdo) da caixa no espaço do destino, em pixels. */
  originX: number;
  originY: number;
  width: number;
  height: number;
  /** RGBA da tinta (alfa não pré-multiplicado). Só vale onde `covered` = 1. */
  pixels: Uint8ClampedArray;
  /** 1 onde algum triângulo da malha cobre o pixel. */
  covered: Uint8Array;
}

const EPS = 1e-6;

/**
 * Desenha a malha deformada. `m` leva coordenadas locais -> pixels do destino (de largura `destW` e
 * altura `destH`); só a parte visível dentro do destino é gerada. Devolve null se nada aparece.
 */
export function rasterizeMesh(
  mesh: Mesh,
  m: Affine,
  tex: Pixels,
  destW: number,
  destH: number
): RasterResult | null {
  const { cols, rows, pos } = mesh;
  const nv = (cols + 1) * (rows + 1);

  // vértices no espaço do destino
  const vx = new Float64Array(nv);
  const vy = new Float64Array(nv);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < nv; k++) {
    const p = applyAffine(m, pos[k * 2], pos[k * 2 + 1]);
    vx[k] = p.x;
    vy[k] = p.y;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(destW, Math.ceil(maxX));
  const y1 = Math.min(destH, Math.ceil(maxY));
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 0 || bh <= 0) return null;

  const pixels = new Uint8ClampedArray(bw * bh * 4);
  const covered = new Uint8Array(bw * bh);
  const td = tex.data;
  const tw = tex.width;
  const th = tex.height;

  const tri = (a: number, b: number, c: number, ua: number, va: number, ub: number, vb: number, uc: number, vc: number) => {
    const ax = vx[a], ay = vy[a], bx = vx[b], by = vy[b], cx = vx[c], cy = vy[c];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) return;
    const inv = 1 / area;
    const sx0 = Math.max(x0, Math.floor(Math.min(ax, bx, cx)));
    const sx1 = Math.min(x1 - 1, Math.ceil(Math.max(ax, bx, cx)));
    const sy0 = Math.max(y0, Math.floor(Math.min(ay, by, cy)));
    const sy1 = Math.min(y1 - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let py = sy0; py <= sy1; py++) {
      const pcy = py + 0.5;
      for (let px = sx0; px <= sx1; px++) {
        const pcx = px + 0.5;
        const w0 = ((bx - pcx) * (cy - pcy) - (cx - pcx) * (by - pcy)) * inv;
        const w1 = ((cx - pcx) * (ay - pcy) - (ax - pcx) * (cy - pcy)) * inv;
        const w2 = 1 - w0 - w1;
        if (w0 < -EPS || w1 < -EPS || w2 < -EPS) continue;

        // coordenadas na textura (centros de texel em .5)
        let tx = (w0 * ua + w1 * ub + w2 * uc) * tw - 0.5;
        let ty = (w0 * va + w1 * vb + w2 * vc) * th - 0.5;
        tx = tx < 0 ? 0 : tx > tw - 1 ? tw - 1 : tx;
        ty = ty < 0 ? 0 : ty > th - 1 ? th - 1 : ty;
        const ix = Math.floor(tx), iy = Math.floor(ty);
        const jx = ix + 1 < tw ? ix + 1 : ix, jy = iy + 1 < th ? iy + 1 : iy;
        const fx = tx - ix, fy = ty - iy;
        const i00 = (iy * tw + ix) * 4, i10 = (iy * tw + jx) * 4, i01 = (jy * tw + ix) * 4, i11 = (jy * tw + jx) * 4;
        const k00 = (1 - fx) * (1 - fy), k10 = fx * (1 - fy), k01 = (1 - fx) * fy, k11 = fx * fy;
        const a00 = td[i00 + 3] * k00, a10 = td[i10 + 3] * k10, a01 = td[i01 + 3] * k01, a11 = td[i11 + 3] * k11;
        const sa = a00 + a10 + a01 + a11;

        const o = (py - y0) * bw + (px - x0);
        covered[o] = 1;
        const q = o * 4;
        if (sa > 1e-9) {
          pixels[q] = (td[i00] * a00 + td[i10] * a10 + td[i01] * a01 + td[i11] * a11) / sa;
          pixels[q + 1] = (td[i00 + 1] * a00 + td[i10 + 1] * a10 + td[i01 + 1] * a01 + td[i11 + 1] * a11) / sa;
          pixels[q + 2] = (td[i00 + 2] * a00 + td[i10 + 2] * a10 + td[i01 + 2] * a01 + td[i11 + 2] * a11) / sa;
        } else {
          pixels[q] = pixels[q + 1] = pixels[q + 2] = 0;
        }
        pixels[q + 3] = sa;
      }
    }
  };

  const stride = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k00 = j * stride + i, k10 = k00 + 1, k01 = k00 + stride, k11 = k01 + 1;
      const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
      tri(k00, k10, k01, u0, v0, u1, v0, u0, v1);
      tri(k10, k11, k01, u1, v0, u1, v1, u0, v1);
    }
  }
  return { originX: x0, originY: y0, width: bw, height: bh, pixels, covered };
}
