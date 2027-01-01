/**
 * `searchTerm`: consulta em inglês usada quando o usuário só escolhe a categoria.
 * `hints`: palavras que, se aparecerem nas TAGS de uma imagem, indicam que ela
 *          pertence à categoria (usadas para filtrar e ordenar os resultados).
 * `label`: o que o usuário vê.
 */
export const CATEGORIES = [
  { slug: "animais", label: "Animais", searchTerm: "animal tattoo",
    hints: ["animal", "animals", "wolf", "lion", "tiger", "bird", "owl", "eagle", "snake", "fox", "bear", "cat", "dog", "horse", "deer", "fish", "dragon", "butterfly", "insect", "spider", "elephant", "wildlife"] },
  { slug: "tribal", label: "Tribal", searchTerm: "tribal tattoo",
    hints: ["tribal", "maori", "polynesian", "samoan", "ethnic", "aztec", "celtic", "totem"] },
  { slug: "minimalista", label: "Minimalista", searchTerm: "minimalist tattoo",
    hints: ["minimalist", "minimal", "minimalism", "simple", "fine line", "fineline", "line art", "small", "outline"] },
  { slug: "cyberpunk", label: "Cyberpunk", searchTerm: "cyberpunk tattoo",
    hints: ["cyberpunk", "cyber", "futuristic", "robot", "sci-fi", "scifi", "neon", "android", "biomechanical", "mechanical"] },
  { slug: "japones", label: "Japonês", searchTerm: "japanese tattoo",
    hints: ["japanese", "japan", "irezumi", "oriental", "asian", "koi", "samurai", "geisha", "oni", "sakura", "chinese"] },
  { slug: "realismo", label: "Realismo", searchTerm: "realistic tattoo",
    hints: ["realistic", "realism", "photorealistic", "hyperrealistic", "portrait", "detailed"] },
  { slug: "geometrico", label: "Geométrico", searchTerm: "geometric tattoo",
    hints: ["geometric", "geometry", "sacred geometry", "polygon", "mandala", "pattern", "symmetry", "triangle", "hexagon"] },
  { slug: "floral", label: "Floral", searchTerm: "floral tattoo",
    hints: ["floral", "flower", "flowers", "rose", "lotus", "botanical", "blossom", "peony", "lily", "leaf", "leaves", "plant"] },
  { slug: "old-school", label: "Old School", searchTerm: "old school tattoo",
    hints: ["old school", "oldschool", "traditional", "vintage", "retro", "flash", "sailor", "americana"] },
  { slug: "blackwork", label: "Blackwork", searchTerm: "blackwork tattoo",
    hints: ["blackwork", "black", "dotwork", "linework", "ink", "black and white", "monochrome"] },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function getCategoryBySlug(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}
