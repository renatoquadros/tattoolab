"use client";

import { useRef, useState } from "react";
import { Camera, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageFileError, readImageFile } from "@/lib/image-file";
import { useTryOnStore } from "@/store/useTryOnStore";
import { cn } from "@/lib/utils";

/** Maior lado da foto do corpo (fotos de celular têm 4000+ px; isso basta e poupa memória). */
export const BODY_PHOTO_MAX_SIDE = 1600;

/** Lê a foto e entrega à store. Compartilhado com o painel de controles ("Trocar foto"). */
export async function loadBodyPhotoFile(file: File): Promise<void> {
  // readImageFile desenha a imagem num canvas: o navegador já aplica a orientação EXIF,
  // então fotos tiradas "em pé" no celular não saem deitadas.
  const dataUrl = await readImageFile(file, { maxSide: BODY_PHOTO_MAX_SIDE, keepAlpha: false });
  useTryOnStore.getState().setBodyPhoto(dataUrl);
}

interface BodyPhotoUploaderProps {
  /** Miniatura da tatuagem escolhida, para o usuário lembrar o que vai testar. */
  tattooPreviewUrl: string;
  tattooName?: string | null;
  /** Mostrado ao reabrir um item salvo: explica por que a foto é pedida de novo. */
  reopening?: boolean;
}

export function BodyPhotoUploader({ tattooPreviewUrl, tattooName, reopening }: BodyPhotoUploaderProps) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      await loadBodyPhotoFile(file);
    } catch (err) {
      setError(err instanceof ImageFileError ? err.message : "Não foi possível abrir essa foto. Tente outra.");
    } finally {
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    void handle(file);
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-3 sm:p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={tattooPreviewUrl}
          alt={tattooName ?? "Tatuagem escolhida"}
          referrerPolicy="no-referrer"
          className="h-20 w-20 shrink-0 rounded-lg bg-white object-contain sm:h-24 sm:w-24"
        />
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Sua tatuagem</p>
          <h2 className="text-lg font-semibold leading-snug tracking-tight text-neutral-900">
            Agora envie a foto do seu corpo
          </h2>
        </div>
      </div>

      {reopening && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Para continuar editando, envie de novo a foto do corpo. Por privacidade, guardamos só o resultado final, não a
          sua foto original.
        </p>
      )}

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
          "space-y-3 rounded-2xl border-2 border-dashed bg-white p-5 text-center transition-colors sm:p-8",
          dragging ? "border-neutral-900 bg-neutral-50" : "border-neutral-300"
        )}
      >
        <p className="text-sm text-neutral-600">
          Tire uma foto da parte do corpo onde quer testar, ou escolha uma da galeria.
        </p>

        {/* Dois inputs: com `capture` abre a câmera traseira direto; sem `capture` o celular oferece câmera ou galeria. */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} />
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onPick} />

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button size="lg" className="w-full sm:w-auto" onClick={() => cameraRef.current?.click()} disabled={busy}>
            <Camera className="h-5 w-5" /> {busy ? "Abrindo..." : "Tirar foto"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => galleryRef.current?.click()}
            disabled={busy}
          >
            <Images className="h-5 w-5" /> Escolher da galeria
          </Button>
        </div>
        <p className="hidden text-xs text-neutral-400 sm:block">Ou arraste a foto para cá.</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="rounded-2xl bg-neutral-100 p-4 text-sm text-neutral-600">
        <p className="mb-2 font-medium text-neutral-800">Para o teste ficar mais realista</p>
        <ul className="list-disc space-y-1 pl-5 leading-relaxed">
          <li>Boa iluminação e a pele à mostra na região onde vai a tatuagem.</li>
          <li>Câmera de frente para a região (sem muito ângulo) e sem tremer.</li>
          <li>Fundo simples ajuda, mas não é obrigatório.</li>
        </ul>
        <p className="mt-3 text-xs text-neutral-400">
          Sua foto fica só no seu aparelho. Apenas o resultado final é enviado, e só se você tocar em salvar.
        </p>
      </div>
    </div>
  );
}
