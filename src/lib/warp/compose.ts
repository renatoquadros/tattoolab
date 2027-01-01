/**
 * Monta a tatuagem sobre a foto: malha deformada -> rasterização -> sombreamento (matemática pura).
 * A MESMA função gera a prévia na tela e o arquivo exportado, então o que se vê é o que se salva.
 */
import { buildMesh, type Size, type WarpParams } from "@/lib/warp/mesh";
import { pickMip, rasterizeMesh, type Affine, type Pixels } from "@/lib/warp/raster";
import { blendInk, type Layer } from "@/lib/warp/shade";

export interface TattooPose {
  /** Centro da tatuagem, em coordenadas lógicas do palco. */
  x: number;
  y: number;
  scale: number;
  /** Graus, horário. */
  rotation: number;
  flipped: boolean;
  opacity: number;
}

/** Local (centrado em 0,0) -> pixels da foto. Mesma ordem do Konva: transladar · girar · escalar (· espelhar). */
export function poseToAffine(pose: TattooPose, res: number): Affine {
  const r = (pose.rotation * Math.PI) / 180;
  const sx = pose.scale * (pose.flipped ? -1 : 1);
  const sy = pose.scale;
  const cos = Math.cos(r), sin = Math.sin(r);
  return {
    a: cos * sx * res,
    b: sin * sx * res,
    c: -sin * sy * res,
    d: cos * sy * res,
    e: pose.x * res,
    f: pose.y * res,
  };
}

export interface ComposeArgs {
  photo: Pixels;
  /** Detalhe local da pele (ver shade.detailMap), na resolução da foto. */
  detail: Float32Array;
  /** Cadeia de mipmaps da tinta (ver raster.buildMipChain). */
  chain: Pixels[];
  /** Tamanho da tatuagem em unidades locais (antes de escala). */
  size: Size;
  pose: TattooPose;
  warp: WarpParams;
  /** Realismo da pele, 0..1. */
  skin: number;
  /** Pixels da foto por unidade lógica do palco. */
  res: number;
}

export function renderTattooLayer(args: ComposeArgs): Layer | null {
  const { photo, detail, chain, size, pose, warp, skin, res } = args;
  if (!(pose.scale > 0) || !(res > 0)) return null;

  const mesh = buildMesh(size, warp);
  const needed = Math.max(size.w, size.h) * pose.scale * res;
  const tex = pickMip(chain, needed);
  const ink = rasterizeMesh(mesh, poseToAffine(pose, res), tex, photo.width, photo.height);
  if (!ink) return null;
  return blendInk(photo, detail, ink, { opacity: pose.opacity, skin });
}

/** Cola a camada sobre a foto (cópia) — usado na exportação. */
export function overlayLayer(photo: Pixels, layer: Layer | null): Pixels {
  const out = new Uint8ClampedArray(photo.data);
  if (layer) {
    for (let y = 0; y < layer.height; y++) {
      for (let x = 0; x < layer.width; x++) {
        const q = (y * layer.width + x) * 4;
        if (layer.data[q + 3] === 0) continue;
        const p = ((layer.y + y) * photo.width + (layer.x + x)) * 4;
        out[p] = layer.data[q];
        out[p + 1] = layer.data[q + 1];
        out[p + 2] = layer.data[q + 2];
        out[p + 3] = 255;
      }
    }
  }
  return { width: photo.width, height: photo.height, data: out };
}

/**
 * O eixo do membro é medido NA FOTO (é a direção do braço/perna), e não deve mudar quando o usuário
 * gira a tatuagem. Para a matemática da malha precisamos dele no referencial da própria imagem:
 * desfaz a rotação e o espelhamento. O eixo é uma reta (sem sentido), então o resultado fica em (-90, 90].
 */
export function localAxisAngle(stageAxisDeg: number, rotationDeg: number, flipped: boolean): number {
  const toRad = Math.PI / 180;
  const s = stageAxisDeg * toRad;
  // direção do eixo na foto (horário a partir da vertical, y para baixo)
  const ax = -Math.sin(s), ay = Math.cos(s);
  // desfaz a rotação da tatuagem
  const r = -rotationDeg * toRad;
  let lx = ax * Math.cos(r) - ay * Math.sin(r);
  const ly = ax * Math.sin(r) + ay * Math.cos(r);
  if (flipped) lx = -lx; // o espelhamento inverte o eixo x local
  let deg = Math.atan2(-lx, ly) / toRad;
  while (deg > 90) deg -= 180;
  while (deg <= -90) deg += 180;
  return deg;
}

/** Parâmetros de deformação no referencial da imagem (eixo convertido). */
export function toLocalWarp(warp: WarpParams, pose: Pick<TattooPose, "rotation" | "flipped">): WarpParams {
  return { ...warp, axis: localAxisAngle(warp.axis, pose.rotation, pose.flipped) };
}
