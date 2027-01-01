"use client";

import { useRef, useState } from "react";
import { ImagePlus, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageFileError, readImageFile, tattooKeepsAlpha } from "@/lib/image-file";
import { useTryOnStore } from "@/store/useTryOnStore";
import { cn } from "@/lib/utils";

/** Maior lado do decalque em pixels (suficiente para um bom teste e para o PNG final). */
export const TATTOO_MAX_SIDE = 1600;

/**
 * crypto.randomUUID só existe em contexto seguro (https ou localhost). Ao testar pelo
 * celular via IP da rede (http://192.168...), ele é undefined — daí o fallback.
 */
function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Lê o arquivo e entrega o decalque à store. Compartilhado com o painel de controles. */
export async function loadTattooFile(file: File): Promise<void> {
  const dataUrl = await readImageFile(file, {
    maxSide: TATTOO_MAX_SIDE,
    keepAlpha: tattooKeepsAlpha(file),
  });
  useTryOnStore.getState().setCustomTattoo({
    id: newId(),
    dataUrl,
    name: file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "decalque",
  });
}

export function TattooUploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      await loadTattooFile(file);
    } catch (err) {
      setError(err instanceof ImageFileError ? err.message : "Não foi possível abrir essa imagem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-neutral-900">Envie o seu decalque</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Já baixou o desenho de uma tatuagem em outro lugar? Envie a imagem aqui e teste no corpo
          do mesmo jeito.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handle(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed bg-white px-6 py-14 text-center transition-colors",
          dragging ? "border-neutral-900 bg-neutral-50" : "border-neutral-300"
        )}
      >
        <UploadCloud className="h-10 w-10 text-neutral-400" />
        <p className="text-sm text-neutral-600">Arraste a imagem para cá ou</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button onClick={() => inputRef.current?.click()} disabled={busy}>
          <ImagePlus className="h-4 w-4" /> {busy ? "Abrindo..." : "Escolher imagem"}
        </Button>
        <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
          PNG, JPG ou WEBP, até 15 MB. PNG com fundo transparente dá o melhor resultado; se o fundo
          for branco, ele é removido automaticamente. A imagem fica só no seu navegador até você salvar.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
