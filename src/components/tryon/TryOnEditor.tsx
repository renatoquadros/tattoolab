"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlertCircle, ArrowLeft, CheckCircle2, Download, Save } from "lucide-react";
import { BodyPhotoUploader } from "@/components/tryon/BodyPhotoUploader";
import { TattooUploader } from "@/components/tryon/TattooUploader";
import { TryOnControls } from "@/components/tryon/TryOnControls";
import type { TryOnCanvasApi } from "@/components/tryon/TryOnCanvas";
import { Button } from "@/components/ui/button";
import { useTryOnStore, type InitialLook } from "@/store/useTryOnStore";
import { downloadDataUrl, downloadFromUrl, toProxyUrl } from "@/lib/download";
import type { TattooImage, TattooTransform } from "@/types";

// Konva depende de APIs do navegador (e do módulo "canvas" no Node): carrega só no cliente.
const TryOnCanvas = dynamic(() => import("@/components/tryon/TryOnCanvas").then((m) => m.TryOnCanvas), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-[4/5] w-full max-w-[480px] animate-pulse rounded-2xl bg-neutral-100" />,
});

interface TryOnEditorProps {
  tattoo: TattooImage;
  /** Posição/tamanho/rotação/opacidade de um item salvo (ao reabrir pelo perfil). */
  initialTransform?: TattooTransform;
  /** Curvatura, eixo, deformação e realismo de um item salvo. */
  initialLook?: InitialLook;
  /** Id do item salvo que está sendo editado (salvar de novo ATUALIZA em vez de duplicar). */
  savedId?: string;
}

type Notice = { kind: "ok" | "error"; text: string; needsLogin?: boolean; needsProfile?: boolean } | null;

export function TryOnEditor({ tattoo, initialTransform, initialLook, savedId }: TryOnEditorProps) {
  const router = useRouter();
  const { data: session } = useSession();

  const bodyPhoto = useTryOnStore((s) => s.bodyPhoto);
  const customTattoo = useTryOnStore((s) => s.customTattoo);

  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  // Depois do 1º salvamento, os seguintes atualizam o mesmo item (não criam duplicatas).
  const [currentSavedId, setCurrentSavedId] = useState<string | undefined>(savedId);
  const canvasApi = useRef<TryOnCanvasApi | null>(null);

  // Começa um editor limpo para ESTA tatuagem (a store é global e sobreviveria à navegação).
  useEffect(() => {
    useTryOnStore.getState().init({ transform: initialTransform, look: initialLook });
    setCurrentSavedId(savedId);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tattoo.id, savedId]);

  const handleReady = useCallback((api: TryOnCanvasApi | null) => {
    canvasApi.current = api;
  }, []);

  // "Tatuagem efetiva": o decalque enviado pelo usuário, se houver; senão a da busca/perfil.
  // Em /try-on/upload ainda não existe tatuagem até o usuário enviar o arquivo.
  const isUploadPlaceholder = tattoo.provider === "upload" && !tattoo.fullUrl;
  const activeTattoo: TattooImage | null = useMemo(() => {
    if (customTattoo) {
      return {
        id: `upload-${customTattoo.id}`,
        sourceId: customTattoo.id,
        provider: "upload",
        imageUrl: customTattoo.dataUrl,
        fullUrl: customTattoo.dataUrl,
        thumbnailUrl: customTattoo.dataUrl,
        width: 0,
        height: 0,
        description: customTattoo.name,
        authorName: null,
        authorUrl: null,
      };
    }
    return isUploadPlaceholder ? null : tattoo;
  }, [customTattoo, isUploadPlaceholder, tattoo]);

  const tattooCanvasUrl = useMemo(
    () => (activeTattoo ? toProxyUrl(activeTattoo.fullUrl) : ""),
    [activeTattoo]
  );

  function exportOrWarn(): string | null {
    const image = canvasApi.current?.exportImage() ?? null;
    if (!image) setNotice({ kind: "error", text: "As imagens ainda estão carregando. Tente de novo em instantes." });
    return image;
  }

  async function handleSave() {
    setNotice(null);
    if (!session?.user) {
      setNotice({ kind: "error", text: "Entre na sua conta para salvar este teste no perfil.", needsLogin: true });
      return;
    }
    if (!activeTattoo) return;
    const image = exportOrWarn();
    if (!image) return;

    const { transform, warp, skin } = useTryOnStore.getState();
    setSaving(true);
    try {
      const res = await fetch("/api/save-tattoo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: currentSavedId,
          // Decalque enviado: vai como data URL (ainda não existe em nenhum servidor).
          // Tatuagem da busca/perfil: vai a URL e o servidor faz a cópia.
          ...(customTattoo
            ? { tattooDataUrl: customTattoo.dataUrl }
            : { imageUrl: activeTattoo.fullUrl }),
          sourceProvider: activeTattoo.provider,
          sourceId: activeTattoo.sourceId,
          category: activeTattoo.category,
          style: activeTattoo.style,
          art: activeTattoo.art,
          posX: transform.x,
          posY: transform.y,
          // O sinal da escala guarda o espelhamento (ver tattoo.schema.ts).
          scale: transform.flipped ? -transform.scale : transform.scale,
          rotation: transform.rotation,
          opacity: transform.opacity,
          curvature: warp.curvature,
          axis: warp.axis,
          skin,
          mesh: warp.mesh,
          compositeDataUrl: image,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "PROFILE_INCOMPLETE") {
          setNotice({ kind: "error", text: "Complete seu cadastro para salvar.", needsProfile: true });
          return;
        }
        throw new Error(data.error ?? "Não foi possível salvar agora.");
      }
      if (data.saved?.id) setCurrentSavedId(data.saved.id);
      setNotice({ kind: "ok", text: "Salvo no seu perfil!" });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Não foi possível salvar agora." });
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadComposite() {
    setNotice(null);
    const image = exportOrWarn();
    if (image) downloadDataUrl(image, "tattoolab-teste.jpg");
  }

  async function handleDownloadTattoo() {
    if (!activeTattoo) return;
    setNotice(null);
    setDownloading(true);
    try {
      await downloadFromUrl(activeTattoo.fullUrl, `tattoolab-tatuagem-${activeTattoo.sourceId.slice(0, 12)}`);
    } catch {
      setNotice({ kind: "error", text: "Não foi possível baixar a imagem da tatuagem." });
    } finally {
      setDownloading(false);
    }
  }

  if (!ready) {
    return <div className="mx-auto aspect-[4/5] w-full max-w-[480px] animate-pulse rounded-2xl bg-neutral-100" />;
  }

  // Passo 1 (só em /try-on/upload): enviar o decalque.
  if (!activeTattoo) return <TattooUploader />;

  // Passo 2: enviar a foto do próprio corpo.
  if (!bodyPhoto) {
    return (
      <BodyPhotoUploader
        tattooPreviewUrl={activeTattoo.imageUrl}
        tattooName={activeTattoo.description}
        reopening={Boolean(savedId)}
      />
    );
  }

  // Passo 3: editor.
  return (
    // pb-28: espaço para a barra fixa de ações no celular não cobrir o fim da página.
    <div className="space-y-4 pb-28 lg:pb-0">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-neutral-500 transition-colors hover:text-neutral-900"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      {notice && (
        <div
          role="status"
          // sticky: o aviso continua visível no topo mesmo depois de rolar até os controles.
          className={
            "sticky top-2 z-30 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-4 py-3 text-sm shadow-sm " +
            (notice.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700")
          }
        >
          {notice.kind === "ok" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{notice.text}</span>
          {notice.kind === "ok" && (
            <Link href="/perfil" className="font-medium underline">Ver meu perfil</Link>
          )}
          {notice.needsLogin && (
            <>
              <Link href="/login" className="font-medium underline">Entrar</Link>
              <span>ou</span>
              <Link href="/cadastro" className="font-medium underline">criar conta</Link>
              <span className="w-full text-xs opacity-70">
                Seu teste atual será perdido ao sair desta tela; baixe a imagem antes, se quiser.
              </span>
            </>
          )}
          {notice.needsProfile && (
            <Link href="/completar-cadastro" className="font-medium underline">Completar cadastro</Link>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-2">
          <TryOnCanvas tattooUrl={tattooCanvasUrl} bodySrc={bodyPhoto} onReady={handleReady} />
          {activeTattoo.provider === "pixabay" && activeTattoo.authorName && (
            <p className="text-center text-xs text-neutral-400">
              Desenho de{" "}
              {activeTattoo.authorUrl ? (
                <a href={activeTattoo.authorUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {activeTattoo.authorName}
                </a>
              ) : (
                activeTattoo.authorName
              )}{" "}
              no Pixabay
            </p>
          )}
        </div>
        <TryOnControls
          onSave={handleSave}
          onDownloadComposite={handleDownloadComposite}
          onDownloadTattoo={handleDownloadTattoo}
          isSaving={saving}
          isDownloading={downloading}
          hasOriginalTattoo={!isUploadPlaceholder}
        />
      </div>

      {/* Barra fixa só no celular: o polegar alcança Salvar/Baixar sem rolar até o fim. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl gap-2">
          <Button className="flex-1" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? "Salvando..." : "Salvar"}
          </Button>
          <Button variant="outline" className="flex-1" onClick={handleDownloadComposite}>
            <Download className="h-4 w-4" /> Baixar teste
          </Button>
        </div>
      </div>
    </div>
  );
}
