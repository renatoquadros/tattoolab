"use client";

import { use } from "react";
import Link from "next/link";
import { RefreshCcw } from "lucide-react";
import { ImageGrid } from "@/components/search/ImageGrid";
import { SearchNotices } from "@/components/search/SearchNotices";
import { Button } from "@/components/ui/button";
import { useTattooSearch } from "@/hooks/useTattooSearch";
import { getCategoryBySlug } from "@/constants/categories";

export default function CategoriaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const category = getCategoryBySlug(slug);

  const { data, isLoading, isError, refetch, isFetching } = useTattooSearch({
    category: category ? slug : undefined,
    random: true,
  });

  if (!category) {
    return (
      <div className="py-16 text-center">
        <p className="text-neutral-500">Categoria não encontrada.</p>
        <Link href="/" className="mt-2 inline-block text-sm font-medium text-neutral-900 underline">
          Voltar para a página inicial
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{category.label}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            5 tatuagens sorteadas. Toque em uma para testar na foto do seu corpo.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCcw className={isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Ver outras 5
        </Button>
      </div>

      {isError && (
        <p className="text-sm text-red-500">Não foi possível carregar essa categoria agora. Tente novamente.</p>
      )}
      <SearchNotices warnings={data?.warnings} />

      <ImageGrid
        images={data?.images ?? []}
        isLoading={isLoading || isFetching}
        skeletonCount={5}
        emptyMessage="Nenhuma tatuagem disponível nesta categoria no momento."
      />
    </div>
  );
}
