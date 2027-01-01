"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Compass,
  Contrast,
  Download,
  FlipHorizontal2,
  Grid3x3,
  RefreshCcw,
  RotateCw,
  Save,
  Sparkles,
  Spline,
  Undo2,
  Upload,
  ZoomIn,
} from "lucide-react";
import { useTryOnStore } from "@/store/useTryOnStore";
import { MAX_SCALE, MIN_SCALE } from "@/lib/stage";
import { ImageFileError } from "@/lib/image-file";
import { MAX_OPACITY, MIN_OPACITY } from "@/lib/saved-settings";
import { loadTattooFile } from "@/components/tryon/TattooUploader";
import { loadBodyPhotoFile } from "@/components/tryon/BodyPhotoUploader";
import { Button } from "@/components/ui/button";

interface TryOnControlsProps {
  onSave: () => void;
  onDownloadComposite: () => void;
  onDownloadTattoo: () => void;
  isSaving?: boolean;
  isDownloading?: boolean;
  /** Existe uma tatuagem "original" (da busca/perfil) para a qual dá para voltar. */
  hasOriginalTattoo: boolean;
}

export function TryOnControls({
  onSave,
  onDownloadComposite,
  onDownloadTattoo,
  isSaving,
  isDownloading,
  hasOriginalTattoo,
}: TryOnControlsProps) {
  const photoFileRef = useRef<HTMLInputElement>(null);
  const tattooFileRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const transform = useTryOnStore((s) => s.transform);
  const customTattoo = useTryOnStore((s) => s.customTattoo);
  const removeWhite = useTryOnStore((s) => s.removeWhite);
  const warp = useTryOnStore((s) => s.warp);
  const skin = useTryOnStore((s) => s.skin);
  const meshMode = useTryOnStore((s) => s.meshMode);
  const setWarp = useTryOnStore((s) => s.setWarp);
  const resetWarp = useTryOnStore((s) => s.resetWarp);
  const setSkin = useTryOnStore((s) => s.setSkin);
  const setMeshMode = useTryOnStore((s) => s.setMeshMode);
  const setAxisGuide = useTryOnStore((s) => s.setAxisGuide);
  const setTransform = useTryOnStore((s) => s.setTransform);
  const toggleFlip = useTryOnStore((s) => s.toggleFlip);
  const resetTransform = useTryOnStore((s) => s.resetTransform);
  const setCustomTattoo = useTryOnStore((s) => s.setCustomTattoo);
  const setRemoveWhite = useTryOnStore((s) => s.setRemoveWhite);

  async function pick(e: React.ChangeEvent<HTMLInputElement>, load: (f: File) => Promise<void>, fallback: string) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFileError(null);
    try {
      await load(file);
    } catch (err) {
      setFileError(err instanceof ImageFileError ? err.message : fallback);
    }
  }

  return (
    <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900">Posição e aparência</h3>

        <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-500">
          <span className="font-medium text-neutral-700">Arraste</span> a tatuagem para mover. No celular, use{" "}
          <span className="font-medium text-neutral-700">dois dedos</span> para aumentar/diminuir e girar. No
          computador, use as alças dos cantos.
        </p>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><ZoomIn className="h-4 w-4" /> Tamanho</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(transform.scale * 100)}%</span>
          </label>
          <input
            type="range"
            min={MIN_SCALE}
            max={MAX_SCALE}
            step={0.01}
            value={transform.scale}
            onChange={(e) => setTransform({ scale: Number(e.target.value) })}
            className="h-8 w-full accent-neutral-800"
            aria-label="Tamanho da tatuagem"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><RotateCw className="h-4 w-4" /> Rotação</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(transform.rotation)}°</span>
          </label>
          <input
            type="range"
            min={-180}
            max={180}
            step={1}
            value={transform.rotation}
            onChange={(e) => setTransform({ rotation: Number(e.target.value) })}
            className="h-8 w-full accent-neutral-800"
            aria-label="Rotação da tatuagem"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><Contrast className="h-4 w-4" /> Opacidade</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(transform.opacity * 100)}%</span>
          </label>
          <input
            type="range"
            min={MIN_OPACITY}
            max={MAX_OPACITY}
            step={0.01}
            value={transform.opacity}
            onChange={(e) => setTransform({ opacity: Number(e.target.value) })}
            className="h-8 w-full accent-neutral-800"
            aria-label="Opacidade da tatuagem (menor = mais transparente)"
          />
          <p className="text-xs text-neutral-400">Menor valor = tatuagem mais transparente.</p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={toggleFlip}>
            <FlipHorizontal2 className="h-4 w-4" /> Espelhar
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={resetTransform}>
            <RefreshCcw className="h-4 w-4" /> Resetar
          </Button>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={removeWhite}
            onChange={(e) => setRemoveWhite(e.target.checked)}
            className="h-5 w-5 accent-neutral-800"
          />
          Remover fundo branco da tatuagem
        </label>
      </section>

      <section className="space-y-4 border-t border-neutral-100 pt-5">
        <h3 className="text-sm font-semibold text-neutral-900">Ajuste à pele</h3>
        <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-500">
          Faz a tatuagem <span className="font-medium text-neutral-700">acompanhar a curva</span> do braço, perna ou
          pescoço. Aumente a <span className="font-medium text-neutral-700">curvatura</span> e, se o membro estiver
          inclinado na foto, ajuste a <span className="font-medium text-neutral-700">direção</span> até a linha azul
          ficar paralela a ele.
        </p>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><Spline className="h-4 w-4" /> Curvatura</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(warp.curvature * 100)}%</span>
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={warp.curvature}
            onChange={(e) => setWarp({ curvature: Number(e.target.value) })}
            className="h-8 w-full accent-neutral-800"
            aria-label="Curvatura: quanto a tatuagem se enrola em volta do membro"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><Compass className="h-4 w-4" /> Direção do braço/perna</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(warp.axis)}°</span>
          </label>
          <input
            type="range"
            min={-90}
            max={90}
            step={1}
            value={warp.axis}
            onChange={(e) => setWarp({ axis: Number(e.target.value) })}
            // Mostra a linha-guia na foto enquanto o dedo/mouse está no controle.
            onPointerDown={() => setAxisGuide(true)}
            onPointerUp={() => setAxisGuide(false)}
            onPointerCancel={() => setAxisGuide(false)}
            onFocus={() => setAxisGuide(true)}
            onBlur={() => setAxisGuide(false)}
            className="h-8 w-full accent-neutral-800"
            aria-label="Direção do braço ou perna na foto, em graus"
          />
          <p className="text-xs text-neutral-400">0° = membro na vertical. Aparece uma linha azul na foto enquanto você ajusta.</p>
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm text-neutral-600">
            <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Realismo da pele</span>
            <span className="tabular-nums text-xs text-neutral-400">{Math.round(skin * 100)}%</span>
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={skin}
            onChange={(e) => setSkin(Number(e.target.value))}
            className="h-8 w-full accent-neutral-800"
            aria-label="Realismo da pele: quanto a textura e o brilho da pele aparecem sobre a tinta"
          />
          <p className="text-xs text-neutral-400">A textura e o brilho da sua foto passam por cima da tinta, como numa tatuagem de verdade.</p>
        </div>

        <Button
          variant={meshMode ? "default" : "outline"}
          size="sm"
          className="w-full"
          aria-pressed={meshMode}
          onClick={() => setMeshMode(!meshMode)}
        >
          <Grid3x3 className="h-4 w-4" /> {meshMode ? "Concluir deformação" : "Deformar manualmente"}
        </Button>
        {meshMode && (
          <p className="text-xs leading-relaxed text-neutral-500">
            Arraste os <span className="font-medium text-sky-700">pontos azuis</span> na foto para puxar o desenho (útil em
            cotovelo, joelho e dobras). As alças de tamanho voltam quando você concluir.
          </p>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={resetWarp}
          disabled={warp.curvature === 0 && !warp.mesh.some((v) => Math.abs(v) > 1e-4)}
        >
          <RefreshCcw className="h-4 w-4" /> Zerar curvatura e deformação
        </Button>
      </section>

      <section className="space-y-3 border-t border-neutral-100 pt-5">
        <h3 className="text-sm font-semibold text-neutral-900">Foto do corpo</h3>
        {/* Sem `capture`: o celular oferece "Tirar foto" ou "Galeria". */}
        <input
          ref={photoFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pick(e, loadBodyPhotoFile, "Não foi possível abrir essa foto.")}
        />
        <Button variant="outline" size="sm" className="w-full" onClick={() => photoFileRef.current?.click()}>
          <Camera className="h-4 w-4" /> Trocar foto
        </Button>
        <p className="text-xs leading-relaxed text-neutral-400">
          Sua foto fica só no seu aparelho. Apenas o resultado final é enviado, e só se você salvar.
        </p>
      </section>

      <section className="space-y-3 border-t border-neutral-100 pt-5">
        <h3 className="text-sm font-semibold text-neutral-900">Tatuagem</h3>
        <input
          ref={tattooFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pick(e, loadTattooFile, "Não foi possível abrir esse decalque.")}
        />
        <Button variant="outline" size="sm" className="w-full" onClick={() => tattooFileRef.current?.click()}>
          <Upload className="h-4 w-4" /> {customTattoo ? "Trocar meu decalque" : "Usar meu próprio decalque"}
        </Button>
        {customTattoo && hasOriginalTattoo && (
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setCustomTattoo(null)}>
            <Undo2 className="h-4 w-4" /> Voltar para a tatuagem escolhida
          </Button>
        )}
        {customTattoo && <p className="truncate text-xs text-neutral-400">Decalque em uso: {customTattoo.name}</p>}
        {fileError && (
          <p role="alert" className="text-xs text-red-600">
            {fileError}
          </p>
        )}
      </section>

      <section className="space-y-2 border-t border-neutral-100 pt-5">
        {/* No celular, Salvar e Baixar teste ficam na barra fixa de baixo (ver TryOnEditor). */}
        <Button className="hidden w-full lg:inline-flex" onClick={onSave} disabled={isSaving}>
          <Save className="h-4 w-4" /> {isSaving ? "Salvando..." : "Salvar no meu perfil"}
        </Button>
        <Button
          variant="outline"
          className="hidden w-full lg:inline-flex"
          onClick={onDownloadComposite}
          disabled={isDownloading}
        >
          <Download className="h-4 w-4" /> Baixar teste no corpo
        </Button>
        <Button variant="outline" className="w-full" onClick={onDownloadTattoo} disabled={isDownloading}>
          <Download className="h-4 w-4" /> Baixar só a tatuagem
        </Button>
      </section>
    </div>
  );
}
