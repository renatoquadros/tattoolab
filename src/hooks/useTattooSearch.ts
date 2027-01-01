"use client";

import { useQuery } from "@tanstack/react-query";
import type { SearchResult } from "@/types";

interface UseTattooSearchParams {
  query?: string;
  category?: string;
  style?: string;
  art?: string;
  page?: number;
  random?: boolean;
}

export function useTattooSearch(params: UseTattooSearchParams) {
  const hasFilter = !!(params.query || params.category || params.style || params.art);

  return useQuery<SearchResult>({
    queryKey: ["tattoo-search", params],
    queryFn: async () => {
      const url = new URL("/api/search", window.location.origin);
      if (params.query) url.searchParams.set("q", params.query);
      if (params.category) url.searchParams.set("category", params.category);
      if (params.style) url.searchParams.set("style", params.style);
      if (params.art) url.searchParams.set("art", params.art);
      if (params.page) url.searchParams.set("page", String(params.page));
      if (params.random) url.searchParams.set("random", "true");

      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Falha na busca de tatuagens");
      return res.json();
    },
    enabled: hasFilter,
    retry: 1,
    staleTime: params.random ? 0 : 1000 * 60 * 5,
    // No modo aleatório, trocar de aba/janela não pode embaralhar as imagens na frente do usuário.
    refetchOnWindowFocus: !params.random,
  });
}
