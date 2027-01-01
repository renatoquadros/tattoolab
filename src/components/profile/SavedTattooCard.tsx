"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { downloadFromUrl } from "@/lib/download";

/**
 * Itens salvos na versão anterior (com corpo artificial) têm uma "parte do corpo".
 * O app não pede mais isso; o mapa existe só para continuar exibindo o rótulo deles.
 */
const LEGACY_BODY_PART_LABELS: Record<string, string> = {
  "braco-esquerdo": "Braço esquerdo",
  "braco-direito": "Braço direito",
  "antebraco-esquerdo": "Antebraço esquerdo",
  "antebraco-direito": "Antebraço direito",
  ombro: "Ombro",
  peito: "Peito",
  costas: "Costas",
  pescoco: "Pescoço",
  mao: "Mão",
  perna: "Perna",
  panturrilha: "Panturrilha",
  coxa: "Coxa",
};

export interface SavedTattooItem {
  id: string;
  imageUrl: string;
  compositeUrl: string | null;
  category: string | null;
  bodyPart: string | null;
  createdAt: string;
}

interface SavedTattooCardProps {
  item: SavedTattooItem;
  onDelete: (id: string) => void;
}

export function SavedTattooCard({ item, onDelete }: SavedTattooCardProps) {
  const [busy, setBusy] = useState<"composite" | "tattoo" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const partLabel = item.bodyPart ? LEGACY_BODY_PART_LABELS[item.bodyPart] ?? item.bodyPart : null;
  const baseName = `tattoolab-${item.id.slice(-6)}`;

  async function download(kind: "composite" | "tattoo") {
    const url = kind === "composite" ? item.compositeUrl : item.imageUrl;
    if (!url) return;
    setBusy(kind);
    setError(null);
    try {
      await downloadFromUrl(url, kind === "composite" ? `${baseName}-teste` : `${baseName}-tatuagem`);
    } catch {
      setError("Não foi possível baixar agora.");
    } finally {
      setBusy(null);
    }
  }

  function confirmDelete() {
    if (window.confirm("Excluir esta tatuagem do seu perfil? Essa ação não pode ser desfeita.")) {
      onDelete(item.id);
    }
  }

  return (
    <Card className="flex flex-col">
      <Link href={`/try-on/saved-${item.id}`} className="group relative block aspect-[4/5] bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.compositeUrl ?? item.imageUrl}
          alt={`Teste de tatuagem${partLabel ? `: ${partLabel}` : ""}`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {/* miniatura da tatuagem original */}
        {item.compositeUrl && (
          <span className="absolute bottom-2 left-2 h-14 w-14 overflow-hidden rounded-lg border border-white bg-white p-1 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.imageUrl} alt="Tatuagem original" className="h-full w-full object-contain" />
          </span>
        )}
        <span className="absolute inset-x-2 top-2 rounded-full bg-neutral-900/80 px-3 py-1 text-center text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
          Editar
        </span>
      </Link>

      <div className="space-y-3 p-3">
        <div className="flex items-baseline justify-between gap-2 text-xs text-neutral-500">
          <span className="font-medium text-neutral-800">{partLabel ?? "Teste de tatuagem"}</span>
          <span>{new Date(item.createdAt).toLocaleDateString("pt-BR")}</span>
        </div>
        {item.category && <p className="-mt-2 text-xs capitalize text-neutral-400">{item.category}</p>}

        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => download("composite")}
            disabled={!item.compositeUrl || busy !== null}
            title="Baixar a imagem do teste no corpo"
          >
            <Download className="h-3.5 w-3.5" /> Teste
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => download("tattoo")}
            disabled={busy !== null}
            title="Baixar só a imagem da tatuagem"
          >
            <Download className="h-3.5 w-3.5" /> Tatuagem
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <Link
            href={`/try-on/saved-${item.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-neutral-700 hover:text-neutral-900 sm:min-h-0 sm:text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Editar
          </Link>
          <Button size="icon" variant="ghost" onClick={confirmDelete} aria-label="Excluir" className="h-8 w-8">
            <Trash2 className="h-4 w-4 text-neutral-400 hover:text-red-500" />
          </Button>
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    </Card>
  );
}
