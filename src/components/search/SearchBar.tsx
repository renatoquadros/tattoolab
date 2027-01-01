"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SearchBar({ initialValue = "" }: { initialValue?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (!value.trim() || value === initialValue) return;

    const timeout = setTimeout(() => {
      router.push(`/buscar?q=${encodeURIComponent(value.trim())}`);
    }, 500);

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative w-full max-w-xl">
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Buscar tatuagem: dragão, rosa, geometria..."
        className="h-12 rounded-full border-neutral-200 bg-white pl-11 text-neutral-800"
      />
    </div>
  );
}
