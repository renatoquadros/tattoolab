"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SearchBar } from "@/components/search/SearchBar";
import { FilterPanel } from "@/components/search/FilterPanel";
import { ImageGrid } from "@/components/search/ImageGrid";
import { SearchNotices } from "@/components/search/SearchNotices";
import { useTattooSearch } from "@/hooks/useTattooSearch";

function BuscarContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const style = searchParams.get("style") ?? undefined;
  const art = searchParams.get("art") ?? undefined;

  const { data, isLoading, isError } = useTattooSearch({ query: q, category, style, art });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Escolha sua tatuagem</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Toque em um desenho para testar na foto do seu corpo. Ou{" "}
          <Link href="/try-on/upload" className="font-medium text-neutral-900 underline underline-offset-2">
            envie o seu próprio decalque
          </Link>
          .
        </p>
      </div>

      <SearchBar initialValue={q} />
      <FilterPanel />

      {isError && (
        <p className="text-sm text-red-500">Não foi possível buscar tatuagens agora. Tente novamente em instantes.</p>
      )}
      <SearchNotices warnings={data?.warnings} />

      <ImageGrid
        images={data?.images ?? []}
        isLoading={isLoading}
        emptyMessage={
          data?.warnings?.length
            ? "Nada para mostrar por enquanto."
            : "Nenhuma tatuagem encontrada. Tente outra palavra-chave ou filtro."
        }
      />
    </div>
  );
}

export default function BuscarPage() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Carregando...</p>}>
      <BuscarContent />
    </Suspense>
  );
}
