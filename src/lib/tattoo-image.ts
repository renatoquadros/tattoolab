/**
 * Prepara a imagem da tatuagem para ser sobreposta na pele.
 *
 * Os desenhos de tatuagem quase sempre vêm sobre fundo branco. Ao remover o
 * branco (com transição suave nas bordas), só a tinta fica sobre a pele — o
 * resultado do teste fica muito mais crível do que um retângulo branco.
 */

const MAX_SIDE = 1400; // limita memória/tempo em imagens grandes

export function processTattooImage(source: HTMLImageElement, removeWhite: boolean): HTMLCanvasElement {
  const ratio = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * ratio));
  const h = Math.max(1, Math.round(source.height * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(source, 0, 0, w, h);
  if (!removeWhite) return canvas;

  const img = ctx.getImageData(0, 0, w, h);
  applyWhiteKey(img.data);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Converte "quase branco" em transparente. Pixels escuros/coloridos (a tinta)
 * ficam intactos; a faixa intermediária recebe alfa proporcional para
 * preservar o anti-aliasing das linhas finas.
 */
export function applyWhiteKey(data: Uint8ClampedArray, low = 175, high = 246): void {
  for (let i = 0; i < data.length; i += 4) {
    const minChannel = Math.min(data[i], data[i + 1], data[i + 2]);
    if (minChannel >= high) {
      data[i + 3] = 0;
    } else if (minChannel > low) {
      const keep = (high - minChannel) / (high - low);
      data[i + 3] = Math.round(data[i + 3] * keep);
    }
  }
}
