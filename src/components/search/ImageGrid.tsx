"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import type { TattooImage } from "@/types";

interface ImageGridProps {
  images: TattooImage[];
  isLoading: boolean;
  /** Quantos esqueletos mostrar enquanto carrega. */
  skeletonCount?: number;
  emptyMessage?: string;
}

export function ImageGrid({
  images,
  isLoading,
  skeletonCount = 8,
  emptyMessage = "Nenhuma tatuagem encontrada. Tente outra palavra-chave ou filtro.",
}: ImageGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <div key={i} className="aspect-square animate-pulse rounded-2xl bg-neutral-100" />
        ))}
      </div>
    );
  }

  if (images.length === 0) {
    return <p className="py-16 text-center text-neutral-400">{emptyMessage}</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {images.map((image, i) => (
        <motion.div
          key={image.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i, 12) * 0.03 }}
        >
          {/* Passo 1 -> 2: escolher a tatuagem abre o editor, que pede a foto do corpo. */}
          <Link
            href={`/try-on/${encodeURIComponent(image.id)}`}
            className="group relative block aspect-square overflow-hidden rounded-2xl border border-neutral-200 bg-white p-2 transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            aria-label={`Testar esta tatuagem${image.description ? `: ${image.description}` : ""}`}
          >
            {/* Desenhos de tatuagem: mostramos inteiros (contain), sem cortar. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.imageUrl}
              alt={image.description ?? "Tatuagem"}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            />
            <span className="pointer-events-none absolute inset-x-2 bottom-2 rounded-full bg-neutral-900/80 px-3 py-1.5 text-center text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              Testar esta tatuagem
            </span>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
