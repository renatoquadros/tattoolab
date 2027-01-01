/**
 * Ligação com o navegador (canvas/ImageData). TODA a lógica de pixels está em mesh/raster/shade/compose
 * (testadas); este arquivo só desenha a foto num canvas na resolução pedida, lê os pixels e devolve a
 * camada pronta. Fica fino de propósito.
 */
import { STAGE_WIDTH } from "@/lib/stage";
import { overlayLayer, renderTattooLayer, type TattooPose } from "@/lib/warp/compose";
import type { Size, WarpParams } from "@/lib/warp/mesh";
import { buildMipChain, type Pixels } from "@/lib/warp/raster";
import { detailMap } from "@/lib/warp/shade";

export interface EngineInputs {
  bodyImg: HTMLImageElement;
  /** Tatuagem já processada (fundo branco removido ou não), como canvas. */
  ink: HTMLCanvasElement;
  stageHeight: number;
  /** Tamanho da tatuagem em unidades locais (antes de escala). */
  size: Size;
}

export interface RenderState {
  pose: TattooPose;
  /** Deformação já no referencial da imagem (ver toLocalWarp). */
  warp: WarpParams;
  skin: number;
}

export interface DisplayLayer {
  canvas: HTMLCanvasElement;
  /** Posição e tamanho em unidades LÓGICAS do palco. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PhotoData {
  photo: Pixels;
  detail: Float32Array;
}

const MAX_CACHED_RESOLUTIONS = 3;

function readPixels(canvas: HTMLCanvasElement): Pixels {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D indisponível");
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: img.data };
}

export function createEngine({ bodyImg, ink, stageHeight, size }: EngineInputs) {
  const chain = buildMipChain(readPixels(ink));
  const cache = new Map<number, PhotoData>();
  let scratch: HTMLCanvasElement | null = null;

  // Enquadramento "cover" da foto no palco (o mesmo do fundo desenhado pelo Konva).
  const target = STAGE_WIDTH / stageHeight;
  const ratio = bodyImg.width / bodyImg.height;
  let cw = bodyImg.width, ch = bodyImg.height, cx = 0, cy = 0;
  if (ratio > target) {
    cw = bodyImg.height * target;
    cx = (bodyImg.width - cw) / 2;
  } else {
    ch = bodyImg.width / target;
    cy = (bodyImg.height - ch) / 2;
  }

  /** Foto + mapa de detalhe na resolução `res` (pixels por unidade lógica); em cache. */
  function photoAt(res: number): PhotoData {
    const key = Math.round(res * 100);
    const hit = cache.get(key);
    if (hit) return hit;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(STAGE_WIDTH * res));
    canvas.height = Math.max(1, Math.round(stageHeight * res));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D indisponível");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bodyImg, cx, cy, cw, ch, 0, 0, canvas.width, canvas.height);
    const photo = readPixels(canvas);
    const data = { photo, detail: detailMap(photo) };

    cache.set(key, data);
    if (cache.size > MAX_CACHED_RESOLUTIONS) cache.delete(cache.keys().next().value as number);
    return data;
  }

  function layerAt(state: RenderState, res: number) {
    const { photo, detail } = photoAt(res);
    const exactRes = photo.width / STAGE_WIDTH; // a largura é arredondada: usa a escala efetiva
    const layer = renderTattooLayer({
      photo,
      detail,
      chain,
      size,
      pose: state.pose,
      warp: state.warp,
      skin: state.skin,
      res: exactRes,
    });
    return { photo, layer, exactRes };
  }

  return {
    /** Pré-calcula a foto numa resolução (evita um "engasgo" no primeiro movimento). */
    prepare(res: number) {
      photoAt(res);
    },

    /** Camada da tatuagem para exibir sobre a foto, pronta num canvas. */
    renderLayer(state: RenderState, res: number): DisplayLayer | null {
      const { layer, exactRes } = layerAt(state, res);
      if (!layer) return null;
      if (!scratch) scratch = document.createElement("canvas");
      if (scratch.width !== layer.width || scratch.height !== layer.height) {
        scratch.width = layer.width;
        scratch.height = layer.height;
      }
      const ctx = scratch.getContext("2d");
      if (!ctx) return null;
      ctx.putImageData(new ImageData(layer.data as Uint8ClampedArray<ArrayBuffer>, layer.width, layer.height), 0, 0);
      return {
        canvas: scratch,
        x: layer.x / exactRes,
        y: layer.y / exactRes,
        width: layer.width / exactRes,
        height: layer.height / exactRes,
      };
    },

    /** JPEG (data URL) da foto COM a tatuagem, no mesmo cálculo da prévia. */
    exportJpeg(state: RenderState, exportWidth: number): string | null {
      const { photo, layer } = layerAt(state, exportWidth / STAGE_WIDTH);
      const merged = overlayLayer(photo, layer);
      const canvas = document.createElement("canvas");
      canvas.width = merged.width;
      canvas.height = merged.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.putImageData(new ImageData(merged.data as Uint8ClampedArray<ArrayBuffer>, merged.width, merged.height), 0, 0);
      return canvas.toDataURL("image/jpeg", 0.92);
    },

    dispose() {
      cache.clear();
      scratch = null;
    },
  };
}

export type CompositeEngine = ReturnType<typeof createEngine>;
