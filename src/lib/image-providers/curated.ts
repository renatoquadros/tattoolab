import { prisma } from "@/lib/prisma";
import type { TattooImage, SearchParams } from "@/types";
import type { Prisma } from "@prisma/client";

export async function searchCurated(
  params: SearchParams
): Promise<{ images: TattooImage[]; total: number }> {
  const where: Prisma.CuratedTattooWhereInput = {};

  if (params.category) where.category = params.category;
  if (params.style) where.style = params.style;
  if (params.art) where.art = params.art;
  if (params.query) {
    where.tags = { has: params.query.toLowerCase() };
  }

  const [rows, total] = await Promise.all([
    prisma.curatedTattoo.findMany({
      where,
      take: params.perPage ?? 10,
      skip: ((params.page ?? 1) - 1) * (params.perPage ?? 10),
      orderBy: { createdAt: "desc" },
    }),
    prisma.curatedTattoo.count({ where }),
  ]);

  return {
    total,
    images: rows.map(mapRow),
  };
}

export async function getCuratedById(id: string): Promise<TattooImage | null> {
  const row = await prisma.curatedTattoo.findUnique({ where: { id } });
  if (!row) return null;
  return mapRow(row);
}

export async function getRandomByCategory(category: string, count = 5): Promise<TattooImage[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      imageUrl: string;
      thumbnailUrl: string;
      category: string;
      style: string | null;
      art: string | null;
      authorName: string | null;
      authorUrl: string | null;
    }>
  >`
    SELECT id, "imageUrl", "thumbnailUrl", category, style, art, "authorName", "authorUrl"
    FROM curated_tattoos
    WHERE category = ${category}
    ORDER BY RANDOM()
    LIMIT ${count}
  `;

  return rows.map((row) => mapRow(row));
}

function mapRow(row: {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  category: string;
  style: string | null;
  art: string | null;
  authorName: string | null;
  authorUrl: string | null;
}): TattooImage {
  return {
    id: `curated-${row.id}`,
    sourceId: row.id,
    provider: "curated",
    imageUrl: row.imageUrl,
    fullUrl: row.imageUrl,
    thumbnailUrl: row.thumbnailUrl,
    width: 0,
    height: 0,
    description: null,
    authorName: row.authorName,
    authorUrl: row.authorUrl,
    category: row.category,
    style: row.style ?? undefined,
    art: row.art ?? undefined,
  };
}
