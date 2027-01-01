"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/select";
import { CATEGORIES } from "@/constants/categories";
import { STYLES, ARTS } from "@/constants/styles";

export function FilterPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/buscar?${params.toString()}`);
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
      <Select
        className="w-full sm:w-auto"
        value={searchParams.get("category") ?? ""}
        onChange={(e) => updateParam("category", e.target.value)}
        aria-label="Categoria"
      >
        <option value="">Categoria</option>
        {CATEGORIES.map((c) => (
          <option key={c.slug} value={c.slug}>{c.label}</option>
        ))}
      </Select>

      <Select
        className="w-full sm:w-auto"
        value={searchParams.get("style") ?? ""}
        onChange={(e) => updateParam("style", e.target.value)}
        aria-label="Estilo"
      >
        <option value="">Estilo</option>
        {STYLES.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </Select>

      <Select
        className="w-full sm:w-auto"
        value={searchParams.get("art") ?? ""}
        onChange={(e) => updateParam("art", e.target.value)}
        aria-label="Arte"
      >
        <option value="">Arte</option>
        {ARTS.map((a) => (
          <option key={a.value} value={a.value}>{a.label}</option>
        ))}
      </Select>
    </div>
  );
}
