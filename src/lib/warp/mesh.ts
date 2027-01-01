/**
 * Malha de deformação da tatuagem (matemática pura, sem DOM/React/Konva — testável em Node).
 *
 * A tatuagem é uma imagem plana. Para "acompanhar as curvas do corpo" ela vira uma GRADE de pontos
 * (malha): cada ponto da grade tem uma posição de origem (na imagem plana) e uma posição de destino
 * (deformada). Dois ajustes movem esses pontos, e se somam:
 *
 *   1. CURVATURA — enrola a imagem em torno de um cilindro (como um braço ou uma perna visto de frente),
 *      com intensidade e direção do eixo ajustáveis. Perto das bordas o desenho "vira" e se comprime.
 *   2. DEFORMAÇÃO MANUAL — o usuário puxa pontos de controle para casos difíceis (cotovelo, dobras).
 *
 * Todas as posições estão em unidades LOCAIS: a imagem de tamanho `size` centrada em (0,0), antes de
 * escala/rotação/espelhamento (que são aplicados depois, por matriz).
 */

export const MESH_COLS = 24;
export const MESH_ROWS = 24;
/** Pontos de controle da deformação manual: uma grade 5x5 (4x4 células). */
export const CONTROL_COLS = 4;
export const CONTROL_ROWS = 4;
export const CONTROL_COUNT = (CONTROL_COLS + 1) * (CONTROL_ROWS + 1);
/** Enrolamento máximo: ~83° para cada lado do centro (perto de 90° a borda desapareceria). */
export const MAX_WRAP_RAD = 1.45;
/** Cada ponto de controle pode se afastar até esta fração do tamanho da imagem. */
export const MAX_CONTROL_OFFSET = 0.6;

export interface Size {
  w: number;
  h: number;
}

export interface WarpParams {
  /** 0 = plana, 1 = enrolada ~83° para cada lado. */
  curvature: number;
  /** Direção do eixo do cilindro, em graus, no mesmo sentido da rotação da tatuagem (horário). 0 = vertical. */
  axis: number;
  /** Deslocamentos (dx,dy) de cada ponto de controle, como fração do tamanho; tamanho 2*CONTROL_COUNT ou vazio. */
  mesh: ArrayLike<number>;
}

export const NO_MESH: number[] = Array.from({ length: CONTROL_COUNT * 2 }, () => 0);

export interface Mesh {
  cols: number;
  rows: number;
  /** (cols+1)*(rows+1) vértices, [x0,y0,x1,y1,...], em unidades locais. */
  pos: Float32Array;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Vetores do eixo (a) e perpendicular (n); sentido horário, igual à rotação do Konva (y para baixo). */
export function axisVectors(axisDeg: number) {
  const r = toRad(axisDeg);
  return { ax: -Math.sin(r), ay: Math.cos(r), nx: Math.cos(r), ny: Math.sin(r) };
}

/** Metade da extensão da imagem medida na direção perpendicular ao eixo (a que se enrola). */
export function wrapHalfExtent(size: Size, axisDeg: number): number {
  const { nx, ny } = axisVectors(axisDeg);
  return (Math.abs(nx) * size.w + Math.abs(ny) * size.h) / 2;
}

/**
 * Projeção ortográfica de um ponto da imagem plana (x,y, relativo ao centro) enrolada num cilindro.
 * No centro a escala é 1 (o desenho não muda de tamanho); nas bordas ele é comprimido por cos(ângulo).
 */
export function cylinderPoint(x: number, y: number, size: Size, curvature: number, axisDeg: number) {
  const phi = clamp(curvature, 0, 1) * MAX_WRAP_RAD;
  if (phi < 1e-6) return { x, y };
  const { ax, ay, nx, ny } = axisVectors(axisDeg);
  const half = wrapHalfExtent(size, axisDeg);
  const radius = half / phi;
  const s = x * nx + y * ny; // distância ao eixo, medida em volta do cilindro
  const t = x * ax + y * ay; // posição ao longo do eixo (não muda)
  const projected = radius * Math.sin(s / radius);
  return { x: projected * nx + t * ax, y: projected * ny + t * ay };
}

/** Interpolação bilinear dos deslocamentos dos pontos de controle em (u,v) ∈ [0,1]². Fração do tamanho. */
export function controlOffsetAt(mesh: ArrayLike<number>, u: number, v: number) {
  if (!mesh || mesh.length < CONTROL_COUNT * 2) return { dx: 0, dy: 0 };
  const fx = clamp(u, 0, 1) * CONTROL_COLS;
  const fy = clamp(v, 0, 1) * CONTROL_ROWS;
  const i0 = Math.min(CONTROL_COLS - 1, Math.floor(fx));
  const j0 = Math.min(CONTROL_ROWS - 1, Math.floor(fy));
  const tx = fx - i0;
  const ty = fy - j0;
  const at = (i: number, j: number, k: 0 | 1) => mesh[((j * (CONTROL_COLS + 1)) + i) * 2 + k];
  const lerp2 = (k: 0 | 1) =>
    at(i0, j0, k) * (1 - tx) * (1 - ty) +
    at(i0 + 1, j0, k) * tx * (1 - ty) +
    at(i0, j0 + 1, k) * (1 - tx) * ty +
    at(i0 + 1, j0 + 1, k) * tx * ty;
  return { dx: lerp2(0), dy: lerp2(1) };
}

export function hasMeshOffsets(mesh: ArrayLike<number> | undefined): boolean {
  if (!mesh) return false;
  for (let i = 0; i < mesh.length; i++) if (Math.abs(mesh[i]) > 1e-4) return true;
  return false;
}

/** Posição de um ponto da imagem (u,v ∈ [0,1]) depois de curvatura + deformação manual. */
export function warpPoint(u: number, v: number, size: Size, warp: WarpParams) {
  const lx = (u - 0.5) * size.w;
  const ly = (v - 0.5) * size.h;
  const c = cylinderPoint(lx, ly, size, warp.curvature, warp.axis);
  const o = controlOffsetAt(warp.mesh, u, v);
  return { x: c.x + o.dx * size.w, y: c.y + o.dy * size.h };
}

export function buildMesh(size: Size, warp: WarpParams, cols = MESH_COLS, rows = MESH_ROWS): Mesh {
  const pos = new Float32Array((cols + 1) * (rows + 1) * 2);
  let k = 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p = warpPoint(i / cols, j / rows, size, warp);
      pos[k++] = p.x;
      pos[k++] = p.y;
    }
  }
  return { cols, rows, pos };
}

/** Posição dos 25 pontos de controle SÓ com a curvatura (sem deslocamento manual). Serve de referência para arrastar. */
export function controlBasePositions(size: Size, curvature: number, axisDeg: number) {
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j <= CONTROL_ROWS; j++) {
    for (let i = 0; i <= CONTROL_COLS; i++) {
      out.push(cylinderPoint((i / CONTROL_COLS - 0.5) * size.w, (j / CONTROL_ROWS - 0.5) * size.h, size, curvature, axisDeg));
    }
  }
  return out;
}

/** Caixa que contém a malha deformada (unidades locais). */
export function meshBounds(mesh: Mesh) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < mesh.pos.length; k += 2) {
    const x = mesh.pos[k], y = mesh.pos[k + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}
