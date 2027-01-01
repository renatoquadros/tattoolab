/**
 * `value` vai na URL (/buscar?style=fineline), `label` é exibido, `term` é uma
 * consulta em inglês e `hints` são palavras que, nas TAGS da imagem, indicam o estilo/arte.
 */
export const STYLES = [
  { value: "fineline", label: "Fineline", term: "fine line",
    hints: ["fine line", "fineline", "linework", "line art", "thin line", "delicate"] },
  { value: "pontilhismo", label: "Pontilhismo", term: "dotwork",
    hints: ["dotwork", "dot work", "stipple", "stippling", "pointillism", "dots"] },
  { value: "aquarela", label: "Aquarela", term: "watercolor",
    hints: ["watercolor", "watercolour", "aquarelle", "paint", "splash"] },
  { value: "neo-tradicional", label: "Neo-tradicional", term: "neo traditional",
    hints: ["neo traditional", "neotraditional", "neo-traditional", "traditional"] },
  { value: "chicano", label: "Chicano", term: "chicano",
    hints: ["chicano", "lowrider", "gangster", "lettering"] },
  { value: "trash-polka", label: "Trash Polka", term: "trash polka",
    hints: ["trash polka", "trashpolka", "red and black", "abstract", "collage"] },
  { value: "ornamental", label: "Ornamental", term: "ornamental",
    hints: ["ornamental", "ornament", "ornate", "filigree", "decorative", "mandala", "lace"] },
] as const;

export const ARTS = [
  { value: "preto-e-cinza", label: "Preto e cinza", term: "black and white",
    hints: ["black and white", "monochrome", "grayscale", "greyscale", "black", "gray", "grey", "bw", "blackwork"] },
  { value: "colorida", label: "Colorida", term: "colorful",
    hints: ["colorful", "colourful", "color", "colour", "colored", "coloured", "multicolor", "rainbow", "vibrant", "watercolor"] },
  { value: "linha-unica", label: "Linha única", term: "single line",
    hints: ["single line", "one line", "continuous line", "line art", "minimal line", "outline"] },
  { value: "3d", label: "3D", term: "3d",
    hints: ["3d", "three dimensional", "3 d", "realistic", "illusion", "optical"] },
  { value: "abstrata", label: "Abstrata", term: "abstract",
    hints: ["abstract", "abstraction", "surreal", "expressionist", "modern art"] },
] as const;

export function getStyleByValue(value: string) {
  return STYLES.find((s) => s.value === value);
}

export function getArtByValue(value: string) {
  return ARTS.find((a) => a.value === value);
}
