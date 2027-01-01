/**
 * Ajustes visuais de um item salvo que não têm coluna própria na tabela `saved_tattoos`:
 * opacidade, curvatura, eixo, realismo da pele e deformação manual.
 *
 * Decisão consciente: guardamos tudo no campo `keyword` (já existente e sem outro uso) em vez de criar
 * colunas, para NÃO exigir migração de banco — um schema novo sem migração aplicada derrubaria todas
 * as consultas ao perfil. Se quiser, dá para migrar depois para colunas próprias e apagar este arquivo.
 *
 * Formato: pares chave=valor separados por ";", ex.: "opacity=0.80;curve=0.45;axis=-20;skin=0.70;mesh=0,0,0.05,..."
 * Itens antigos só têm "opacity=0.80" (ou nada): os demais campos simplesmente não existem.
 */
import { CONTROL_COUNT, MAX_CONTROL_OFFSET, hasMeshOffsets } from "@/lib/warp/mesh";

export const MIN_OPACITY = 0.1;
export const MAX_OPACITY = 1;

export interface SavedSettings {
  opacity?: number;
  curvature?: number;
  axis?: number;
  skin?: number;
  /** 2*CONTROL_COUNT deslocamentos (fração do tamanho). */
  mesh?: number[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return MAX_OPACITY;
  return clamp(value, MIN_OPACITY, MAX_OPACITY);
}

const num = (raw: string): number | null => {
  if (!/^-?[0-9]*\.?[0-9]+$/.test(raw)) return null;
  const v = Number(raw);
  return Number.isFinite(v) ? v : null;
};

export function encodeSettings(settings: SavedSettings): string | null {
  const parts: string[] = [];
  if (settings.opacity !== undefined) parts.push(`opacity=${clampOpacity(settings.opacity).toFixed(2)}`);
  if (settings.curvature !== undefined) parts.push(`curve=${clamp(settings.curvature, 0, 1).toFixed(3)}`);
  if (settings.axis !== undefined) parts.push(`axis=${clamp(settings.axis, -90, 90).toFixed(1)}`);
  if (settings.skin !== undefined) parts.push(`skin=${clamp(settings.skin, 0, 1).toFixed(2)}`);
  // A malha só é gravada se o usuário realmente deformou algo (50 números ocupariam espaço à toa).
  if (settings.mesh && settings.mesh.length === CONTROL_COUNT * 2 && hasMeshOffsets(settings.mesh)) {
    parts.push(`mesh=${settings.mesh.map((v) => clamp(v, -MAX_CONTROL_OFFSET, MAX_CONTROL_OFFSET).toFixed(3)).join(",")}`);
  }
  return parts.length ? parts.join(";") : null;
}

/** Lê o que houver de válido; qualquer pedaço malformado é ignorado (nunca lança). */
export function decodeSettings(raw: string | null | undefined): SavedSettings {
  const out: SavedSettings = {};
  if (!raw) return out;
  for (const piece of raw.split(";")) {
    const eq = piece.indexOf("=");
    if (eq < 1) continue;
    const key = piece.slice(0, eq).trim();
    const value = piece.slice(eq + 1).trim();
    switch (key) {
      case "opacity": {
        const v = num(value);
        if (v !== null && v > 0) out.opacity = clampOpacity(v);
        break;
      }
      case "curve": {
        const v = num(value);
        if (v !== null) out.curvature = clamp(v, 0, 1);
        break;
      }
      case "axis": {
        const v = num(value);
        if (v !== null) out.axis = clamp(v, -90, 90);
        break;
      }
      case "skin": {
        const v = num(value);
        if (v !== null) out.skin = clamp(v, 0, 1);
        break;
      }
      case "mesh": {
        const nums = value.split(",").map(num);
        if (nums.length === CONTROL_COUNT * 2 && nums.every((v) => v !== null)) {
          out.mesh = (nums as number[]).map((v) => clamp(v, -MAX_CONTROL_OFFSET, MAX_CONTROL_OFFSET));
        }
        break;
      }
    }
  }
  return out;
}

/** Ajuste ao corpo + realismo que o editor precisa para REABRIR um item salvo. */
export interface SavedLook {
  warp: { curvature: number; axis: number; mesh: number[] };
  skin: number;
}

/**
 * Itens salvos ANTES do "ajuste à pele" não têm `skin` (nem curvatura): reabrem com tudo em 0, ou seja,
 * exatamente como foram salvos (multiply simples, sem deformação). Itens novos sempre gravam todos.
 */
export function lookFromSettings(settings: SavedSettings): SavedLook {
  return {
    warp: {
      curvature: settings.curvature ?? 0,
      axis: settings.axis ?? 0,
      mesh: settings.mesh ?? Array.from({ length: CONTROL_COUNT * 2 }, () => 0),
    },
    skin: settings.skin ?? 0,
  };
}
