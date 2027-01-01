import { create } from "zustand";
import { CONTROL_COUNT, MAX_CONTROL_OFFSET, NO_MESH } from "@/lib/warp/mesh";
import {
  DEFAULT_STAGE_HEIGHT,
  MAX_STAGE_HEIGHT,
  MIN_STAGE_HEIGHT,
  STAGE_WIDTH,
  clampPointToStage,
} from "@/lib/stage";
import type { TattooTransform, TattooWarp } from "@/types";

/** Transformação inicial: centralizada no palco padrão, no tamanho normal e opaca. */
export const DEFAULT_TRANSFORM: TattooTransform = {
  x: STAGE_WIDTH / 2,
  y: DEFAULT_STAGE_HEIGHT / 2,
  scale: 1,
  rotation: 0,
  flipped: false,
  opacity: 1,
};

/** Realismo da pele para tatuagens NOVAS. (Itens antigos, sem esse ajuste salvo, abrem com 0 = como foram salvos.) */
export const DEFAULT_SKIN = 0.7;

export const DEFAULT_WARP: TattooWarp = { curvature: 0, axis: 0, mesh: NO_MESH };

/** Decalque enviado pelo usuário (no lugar de uma tatuagem da busca). */
export interface CustomTattoo {
  id: string;
  dataUrl: string;
  name: string;
}

/** Ajustes que vêm de um item salvo ao reabrir. */
export interface InitialLook {
  warp?: TattooWarp;
  skin?: number;
}

interface TryOnState {
  /** Foto do corpo do usuário (data URL). Fica só no navegador; nunca é enviada sozinha ao servidor. */
  bodyPhoto: string | null;
  removeWhite: boolean;
  /** Decalque enviado pelo usuário; quando existe, substitui a tatuagem da busca. */
  customTattoo: CustomTattoo | null;
  transform: TattooTransform;
  /** Ajuste ao relevo do corpo: curvatura cilíndrica + deformação manual. */
  warp: TattooWarp;
  /** Realismo da pele (0 = chapado, 1 = pele atravessa a tinta). */
  skin: number;
  /** Modo "deformar": mostra os pontos de controle para o usuário puxar. */
  meshMode: boolean;
  /** Mostra a linha-guia do eixo enquanto o usuário ajusta a direção. */
  axisGuide: boolean;
  /** Altura do palco, que acompanha a proporção da foto (ver lib/stage.ts). */
  stageHeight: number;
  /**
   * false = a posição ainda é a automática (centro do palco): acompanha a foto.
   * true  = o usuário já moveu a tatuagem (ou veio de um item salvo): a posição é respeitada.
   */
  placed: boolean;

  /** Reinicia tudo para um novo editor (a store é global e sobreviveria à navegação). */
  init: (initial?: { transform?: TattooTransform; look?: InitialLook }) => void;
  setBodyPhoto: (dataUrl: string | null) => void;
  setRemoveWhite: (value: boolean) => void;
  setCustomTattoo: (tattoo: CustomTattoo | null) => void;
  setTransform: (patch: Partial<TattooTransform>) => void;
  setStageHeight: (height: number) => void;
  toggleFlip: () => void;
  resetTransform: () => void;
  setWarp: (patch: Partial<Pick<TattooWarp, "curvature" | "axis">>) => void;
  /** Move UM ponto de controle da malha (índice 0..24), em fração do tamanho da tatuagem. */
  setMeshPoint: (index: number, dx: number, dy: number) => void;
  /** Volta curvatura, eixo e deformação ao estado plano (o realismo da pele não muda). */
  resetWarp: () => void;
  setSkin: (value: number) => void;
  setMeshMode: (on: boolean) => void;
  setAxisGuide: (on: boolean) => void;
}

const centered = (stageHeight: number) => ({ x: STAGE_WIDTH / 2, y: stageHeight / 2 });

export const useTryOnStore = create<TryOnState>((set) => ({
  bodyPhoto: null,
  removeWhite: true,
  customTattoo: null,
  transform: DEFAULT_TRANSFORM,
  warp: DEFAULT_WARP,
  skin: DEFAULT_SKIN,
  meshMode: false,
  axisGuide: false,
  stageHeight: DEFAULT_STAGE_HEIGHT,
  placed: false,

  init: (initial) =>
    set({
      bodyPhoto: null,
      removeWhite: true,
      customTattoo: null,
      warp: initial?.look?.warp ?? DEFAULT_WARP,
      skin: initial?.look?.skin ?? DEFAULT_SKIN,
      meshMode: false,
      axisGuide: false,
      transform: initial?.transform ?? DEFAULT_TRANSFORM,
      stageHeight: DEFAULT_STAGE_HEIGHT,
      placed: Boolean(initial?.transform),
    }),

  setBodyPhoto: (bodyPhoto) => set({ bodyPhoto }),
  setRemoveWhite: (removeWhite) => set({ removeWhite }),

  // Um decalque novo começa centralizado e no tamanho padrão (a posição antiga não faz sentido nele).
  setCustomTattoo: (customTattoo) =>
    set((s) =>
      customTattoo
        ? {
            customTattoo,
            placed: false,
            transform: { ...DEFAULT_TRANSFORM, ...centered(s.stageHeight), opacity: s.transform.opacity },
          }
        : { customTattoo }
    ),

  setTransform: (patch) =>
    set((s) => ({
      transform: { ...s.transform, ...patch },
      // Mexer na posição (arrastar) "fixa" a tatuagem; tamanho/rotação/opacidade não.
      placed: s.placed || patch.x !== undefined || patch.y !== undefined,
    })),

  // Chamado quando a foto carrega: o palco muda de altura, então a tatuagem automática
  // continua no centro e a já posicionada é mantida dentro do palco.
  setStageHeight: (height) =>
    set((s) => {
      const stageHeight = Math.min(MAX_STAGE_HEIGHT, Math.max(MIN_STAGE_HEIGHT, Math.round(height)));
      const pos = s.placed ? clampPointToStage(s.transform.x, s.transform.y, stageHeight) : centered(stageHeight);
      return { stageHeight, transform: { ...s.transform, ...pos } };
    }),

  toggleFlip: () => set((s) => ({ transform: { ...s.transform, flipped: !s.transform.flipped } })),

  resetTransform: () =>
    set((s) => ({ transform: { ...DEFAULT_TRANSFORM, ...centered(s.stageHeight) }, placed: false })),

  setWarp: (patch) =>
    set((s) => ({
      warp: {
        ...s.warp,
        ...(patch.curvature !== undefined ? { curvature: Math.min(1, Math.max(0, patch.curvature)) } : {}),
        ...(patch.axis !== undefined ? { axis: Math.min(90, Math.max(-90, patch.axis)) } : {}),
      },
    })),

  setMeshPoint: (index, dx, dy) =>
    set((s) => {
      if (!Number.isInteger(index) || index < 0 || index >= CONTROL_COUNT) return s;
      const clampOffset = (v: number) => (Number.isFinite(v) ? Math.min(MAX_CONTROL_OFFSET, Math.max(-MAX_CONTROL_OFFSET, v)) : 0);
      const mesh = s.warp.mesh.length === CONTROL_COUNT * 2 ? [...s.warp.mesh] : [...NO_MESH];
      mesh[index * 2] = clampOffset(dx);
      mesh[index * 2 + 1] = clampOffset(dy);
      return { warp: { ...s.warp, mesh } };
    }),

  resetWarp: () => set({ warp: DEFAULT_WARP }),
  setSkin: (value) => set({ skin: Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : DEFAULT_SKIN }),
  setMeshMode: (meshMode) => set({ meshMode }),
  setAxisGuide: (axisGuide) => set({ axisGuide }),
}));
