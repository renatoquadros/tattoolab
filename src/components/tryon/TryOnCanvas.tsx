"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Circle, Group, Image as KonvaImage, Layer, Line, Rect, Stage, Transformer } from "react-konva";
import useImage from "use-image";
import type Konva from "konva";
import { useTryOnStore } from "@/store/useTryOnStore";
import {
  STAGE_WIDTH,
  clampPointToStage,
  fitScale,
  normalizeDegrees,
  pinchStep,
  stageHeightForPhoto,
  touchMetrics,
  type PinchMetrics,
} from "@/lib/stage";
import { processTattooImage } from "@/lib/tattoo-image";
import { toLocalWarp } from "@/lib/warp/compose";
import { createEngine, type CompositeEngine } from "@/lib/warp/engine";
import { buildMesh, controlBasePositions, meshBounds } from "@/lib/warp/mesh";

/** Tamanho (lado maior) da tatuagem na escala 1, em coordenadas lógicas. */
const BASE_TATTOO_SIZE = 220;
/** O arquivo exportado fica entre estas larguras (a foto do usuário já vem reduzida a ≤1600px). */
const MIN_EXPORT_WIDTH = 960;
const MAX_EXPORT_WIDTH = 1440;
/** A imagem ocupa no máximo esta fração da altura da tela, para os controles ficarem ao alcance. */
const MAX_HEIGHT_SHARE = 0.72;
/** Resolução máxima da prévia (pixels por unidade lógica) — mais que isso só gasta bateria. */
const MAX_PREVIEW_RES = 2;
/** Enquanto o usuário mexe a prévia é desenhada nesta fração da resolução; depois refina. */
const INTERACTIVE_QUALITY = 0.5;
const SETTLE_MS = 160;

export interface TryOnCanvasApi {
  /** JPEG (data URL) do teste, sem alças nem guias. null se ainda estiver carregando. */
  exportImage: () => string | null;
}

interface TryOnCanvasProps {
  /** URL da tatuagem JÁ no formato same-origin (ver toProxyUrl). */
  tattooUrl: string;
  /** Foto do corpo enviada pelo usuário (data URL). */
  bodySrc: string;
  onReady?: (api: TryOnCanvasApi | null) => void;
}

export function TryOnCanvas({ tattooUrl, bodySrc, onReady }: TryOnCanvasProps) {
  const transform = useTryOnStore((s) => s.transform);
  const warp = useTryOnStore((s) => s.warp);
  const meshMode = useTryOnStore((s) => s.meshMode);
  const axisGuide = useTryOnStore((s) => s.axisGuide);
  const removeWhite = useTryOnStore((s) => s.removeWhite);
  const stageHeight = useTryOnStore((s) => s.stageHeight);
  const setTransform = useTryOnStore((s) => s.setTransform);
  const setStageHeight = useTryOnStore((s) => s.setStageHeight);
  const setMeshPoint = useTryOnStore((s) => s.setMeshPoint);

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const groupRef = useRef<Konva.Group>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const layerImgRef = useRef<Konva.Image>(null);
  const pinchRef = useRef<PinchMetrics | null>(null);
  const engineRef = useRef<CompositeEngine | null>(null);
  const viewScaleRef = useRef(1);
  const rafRef = useRef(0);
  const settleRef = useRef<number | undefined>(undefined);

  const [selected, setSelected] = useState(true);
  const [view, setView] = useState({ width: STAGE_WIDTH, maxHeight: 640 });
  const [coarsePointer, setCoarsePointer] = useState(false);

  const [bodyImg] = useImage(bodySrc);
  const [tattooImg, tattooStatus] = useImage(tattooUrl, "anonymous");

  // Largura disponível + altura máxima. A altura da janela no celular muda ao rolar (a barra de
  // endereço some/aparece); recalcular a cada mudança faria a imagem "pulsar". Por isso a altura
  // só é relida quando a LARGURA muda (girar o aparelho, redimensionar a janela).
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let lastInnerWidth = window.innerWidth;
    let maxHeight = Math.max(320, Math.round(window.innerHeight * MAX_HEIGHT_SHARE));
    const update = () => setView({ width: Math.max(200, el.clientWidth), maxHeight });
    const onResize = () => {
      if (window.innerWidth !== lastInnerWidth) {
        lastInnerWidth = window.innerWidth;
        maxHeight = Math.max(320, Math.round(window.innerHeight * MAX_HEIGHT_SHARE));
      }
      update();
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    setCoarsePointer(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  // O palco acompanha a proporção da foto.
  useEffect(() => {
    if (bodyImg) setStageHeight(stageHeightForPhoto(bodyImg.width, bodyImg.height));
  }, [bodyImg, setStageHeight]);

  const viewScale = fitScale(view.width, stageHeight, view.maxHeight);
  viewScaleRef.current = viewScale;

  const processed = useMemo(
    () => (tattooImg ? processTattooImage(tattooImg, removeWhite) : null),
    [tattooImg, removeWhite]
  );

  const base = useMemo(() => {
    if (!processed) return { w: BASE_TATTOO_SIZE, h: BASE_TATTOO_SIZE };
    const r = BASE_TATTOO_SIZE / Math.max(processed.width, processed.height);
    return { w: processed.width * r, h: processed.height * r };
  }, [processed]);

  // O eixo é medido NA FOTO (direção do braço); a malha precisa dele no referencial da imagem.
  const localWarp = useMemo(
    () => toLocalWarp(warp, { rotation: transform.rotation, flipped: transform.flipped }),
    [warp, transform.rotation, transform.flipped]
  );

  // Contorno da tatuagem já deformada: é o que o usuário agarra/redimensiona.
  const bounds = useMemo(() => meshBounds(buildMesh(base, localWarp)), [base, localWarp]);

  const handleBase = useMemo(
    () => controlBasePositions(base, localWarp.curvature, localWarp.axis),
    [base, localWarp.curvature, localWarp.axis]
  );

  // Enquadramento "cover": só corta quando a proporção da foto passou dos limites do palco.
  const bodyCrop = useMemo(() => {
    if (!bodyImg) return undefined;
    const target = STAGE_WIDTH / stageHeight;
    const ratio = bodyImg.width / bodyImg.height;
    let cw = bodyImg.width;
    let ch = bodyImg.height;
    let cx = 0;
    let cy = 0;
    if (ratio > target) {
      cw = bodyImg.height * target;
      cx = (bodyImg.width - cw) / 2;
    } else {
      ch = bodyImg.width / target;
      cy = (bodyImg.height - ch) / 2;
    }
    return { x: cx, y: cy, width: cw, height: ch };
  }, [bodyImg, stageHeight]);

  // ---- Desenho da tatuagem (motor testado: malha -> rasterização -> pele através da tinta) ----

  const previewRes = useCallback((quality: number) => {
    const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    return Math.max(0.5, Math.min(MAX_PREVIEW_RES, viewScaleRef.current * dpr) * quality);
  }, []);

  const draw = useCallback(
    (quality: number) => {
      const engine = engineRef.current;
      const node = layerImgRef.current;
      if (!engine || !node) return;
      const s = useTryOnStore.getState();
      const layer = engine.renderLayer(
        { pose: s.transform, warp: toLocalWarp(s.warp, s.transform), skin: s.skin },
        previewRes(quality)
      );
      if (!layer) {
        node.visible(false);
      } else {
        node.visible(true);
        node.image(layer.canvas);
        node.setAttrs({ x: layer.x, y: layer.y, width: layer.width, height: layer.height });
      }
      node.getLayer()?.batchDraw();
    },
    [previewRes]
  );

  // Enquanto o usuário mexe: desenha rápido (meia resolução, no próximo quadro); parou: refina.
  const requestDraw = useCallback(() => {
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        draw(INTERACTIVE_QUALITY);
      });
    }
    window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => draw(1), SETTLE_MS);
  }, [draw]);

  useEffect(() => {
    if (!bodyImg || !processed) return;
    const engine = createEngine({ bodyImg, ink: processed, stageHeight, size: base });
    engineRef.current = engine;
    draw(1);
    // Pré-calcula a resolução da prévia para o primeiro arrasto não engasgar.
    const warmup = window.setTimeout(() => engine.prepare(previewRes(INTERACTIVE_QUALITY)), 60);
    return () => {
      window.clearTimeout(warmup);
      engine.dispose();
      engineRef.current = null;
      layerImgRef.current?.visible(false);
    };
  }, [bodyImg, processed, stageHeight, base, draw, previewRes]);

  useEffect(() => {
    const unsubscribe = useTryOnStore.subscribe((s, prev) => {
      if (s.transform !== prev.transform || s.warp !== prev.warp || s.skin !== prev.skin) requestDraw();
    });
    return () => {
      unsubscribe();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      window.clearTimeout(settleRef.current);
    };
  }, [requestDraw]);

  // Girar o aparelho / redimensionar muda a resolução: redesenha.
  useEffect(() => {
    requestDraw();
  }, [viewScale, requestDraw]);

  // Alças de redimensionar/girar acompanham o contorno (que muda com curvatura e deformação).
  const showTransformer = selected && !meshMode && Boolean(processed);
  useEffect(() => {
    const tr = trRef.current;
    const group = groupRef.current;
    if (showTransformer && tr && group) {
      tr.nodes([group]);
      tr.forceUpdate();
      tr.getLayer()?.batchDraw();
    }
  }, [showTransformer, bounds.minX, bounds.minY, bounds.width, bounds.height]);

  useEffect(() => {
    if (!onReady) return;
    onReady({
      exportImage: () => {
        const engine = engineRef.current;
        if (!engine || !bodyImg) return null;
        const s = useTryOnStore.getState();
        const exportWidth = Math.min(MAX_EXPORT_WIDTH, Math.max(MIN_EXPORT_WIDTH, bodyImg.width));
        // O mesmo cálculo da prévia, em resolução maior: o que se vê é o que se salva (sem alças nem guias).
        return engine.exportJpeg(
          { pose: s.transform, warp: toLocalWarp(s.warp, s.transform), skin: s.skin },
          exportWidth
        );
      },
    });
    return () => onReady(null);
  }, [onReady, bodyImg, processed]);

  // Pinça com dois dedos: afastar/aproximar = tamanho; girar os dedos = girar a tatuagem.
  // Funciona mesmo que os dedos não estejam exatamente sobre a tatuagem.
  function handleTouchMove(e: Konva.KonvaEventObject<TouchEvent>) {
    const touches = e.evt.touches;
    if (touches.length !== 2) {
      pinchRef.current = null;
      return;
    }
    if (e.evt.cancelable) e.evt.preventDefault();
    if (groupRef.current?.isDragging()) groupRef.current.stopDrag();

    const metrics = touchMetrics(touches[0].clientX, touches[0].clientY, touches[1].clientX, touches[1].clientY);
    const previous = pinchRef.current;
    pinchRef.current = metrics;
    if (!previous) return;

    const { transform: t } = useTryOnStore.getState();
    setTransform(pinchStep(previous, metrics, t.scale, t.rotation));
  }

  const isGroup = (e: Konva.KonvaEventObject<unknown>) => e.target === groupRef.current;
  const loading = !bodyImg || (!processed && tattooStatus !== "failed");
  const px = (n: number) => n / viewScale; // tamanho constante NA TELA, apesar da escala do palco
  const localPx = (n: number) => n / (viewScale * transform.scale); // idem, dentro do grupo da tatuagem

  // Guia do eixo (em coordenadas do palco, pois o eixo é medido na foto).
  const axisRad = (warp.axis * Math.PI) / 180;
  const guideLen = Math.max(base.w, base.h) * transform.scale * 0.8;
  const guidePoints = [
    transform.x + Math.sin(axisRad) * guideLen,
    transform.y - Math.cos(axisRad) * guideLen,
    transform.x - Math.sin(axisRad) * guideLen,
    transform.y + Math.cos(axisRad) * guideLen,
  ];

  const controlPositions = handleBase.map((b, k) => ({
    k,
    x: b.x + (warp.mesh[k * 2] ?? 0) * base.w,
    y: b.y + (warp.mesh[k * 2 + 1] ?? 0) * base.h,
  }));

  return (
    <div ref={containerRef} className="w-full">
      <div
        // pan-y: deixa o dedo rolar a página sobre a foto; o Konva bloqueia a rolagem só quando
        // o toque começa na tatuagem (arrastar) ou durante a pinça.
        className="relative mx-auto touch-pan-y select-none overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 shadow-sm"
        style={{ width: STAGE_WIDTH * viewScale, height: stageHeight * viewScale }}
      >
        <Stage
          ref={stageRef}
          width={STAGE_WIDTH * viewScale}
          height={stageHeight * viewScale}
          scaleX={viewScale}
          scaleY={viewScale}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) setSelected(false);
          }}
          onTouchStart={(e) => {
            if (e.target === e.target.getStage()) setSelected(false);
          }}
          onTouchMove={handleTouchMove}
          onTouchEnd={(e) => {
            if (e.evt.touches.length < 2) pinchRef.current = null;
          }}
        >
          <Layer>
            {bodyImg && (
              <KonvaImage image={bodyImg} width={STAGE_WIDTH} height={stageHeight} crop={bodyCrop} listening={false} />
            )}

            {/* Tatuagem já deformada e com a pele atravessando a tinta; imagem/posição definidas por draw(). */}
            <KonvaImage ref={layerImgRef} image={undefined} listening={false} />

            {axisGuide && (
              <Line
                points={guidePoints}
                stroke="#0ea5e9"
                strokeWidth={px(2)}
                dash={[px(10), px(7)]}
                lineCap="round"
                listening={false}
              />
            )}

            {processed && (
              // Grupo "fantasma": não desenha a tatuagem, só serve para arrastar/girar/redimensionar,
              // acompanhando o contorno deformado. A tatuagem de verdade é a camada acima.
              <Group
                ref={groupRef}
                x={transform.x}
                y={transform.y}
                scaleX={transform.scale * (transform.flipped ? -1 : 1)}
                scaleY={transform.scale}
                rotation={transform.rotation}
                draggable
                onMouseDown={() => setSelected(true)}
                onTouchStart={() => setSelected(true)}
                // Mantém o centro da tatuagem dentro da foto (no celular é fácil "perdê-la" fora da tela).
                onDragMove={(e) => {
                  if (!isGroup(e)) return;
                  const node = e.target;
                  const p = clampPointToStage(node.x(), node.y(), stageHeight);
                  node.position(p);
                  setTransform(p); // a camada acompanha o arrasto em tempo real
                }}
                onDragEnd={(e) => {
                  if (isGroup(e)) setTransform({ x: e.target.x(), y: e.target.y() });
                }}
                onTransform={(e) => {
                  if (!isGroup(e)) return;
                  const node = e.target;
                  setTransform({
                    x: node.x(),
                    y: node.y(),
                    scale: Math.abs(node.scaleX()),
                    rotation: normalizeDegrees(node.rotation()),
                  });
                }}
                onTransformEnd={(e) => {
                  if (!isGroup(e)) return;
                  const node = e.target;
                  setTransform({
                    x: node.x(),
                    y: node.y(),
                    scale: Math.abs(node.scaleX()),
                    rotation: normalizeDegrees(node.rotation()),
                  });
                }}
              >
                <Rect
                  x={bounds.minX}
                  y={bounds.minY}
                  width={bounds.width}
                  height={bounds.height}
                  fill="rgba(0,0,0,0.001)"
                />

                {meshMode && (
                  <>
                    {/* grade que liga os pontos de controle (só feedback visual) */}
                    {Array.from({ length: 5 }, (_, j) => (
                      <Line
                        key={`row-${j}`}
                        points={controlPositions.filter((c) => Math.floor(c.k / 5) === j).flatMap((c) => [c.x, c.y])}
                        stroke="#0ea5e9"
                        strokeWidth={localPx(1.5)}
                        listening={false}
                      />
                    ))}
                    {Array.from({ length: 5 }, (_, i) => (
                      <Line
                        key={`col-${i}`}
                        points={controlPositions.filter((c) => c.k % 5 === i).flatMap((c) => [c.x, c.y])}
                        stroke="#0ea5e9"
                        strokeWidth={localPx(1.5)}
                        listening={false}
                      />
                    ))}
                    {controlPositions.map((c) => (
                      <Circle
                        key={c.k}
                        x={c.x}
                        y={c.y}
                        radius={localPx(coarsePointer ? 15 : 9)}
                        fill="#ffffff"
                        stroke="#0284c7"
                        strokeWidth={localPx(2.5)}
                        draggable
                        onDragMove={(e) => {
                          const b = handleBase[c.k];
                          setMeshPoint(c.k, (e.target.x() - b.x) / base.w, (e.target.y() - b.y) / base.h);
                        }}
                      />
                    ))}
                  </>
                )}
              </Group>
            )}

            {showTransformer && (
              <Transformer
                ref={trRef}
                rotateEnabled
                keepRatio
                // Alças maiores em telas de toque (dedo ≠ ponteiro do mouse).
                anchorSize={px(coarsePointer ? 30 : 14)}
                anchorCornerRadius={px(coarsePointer ? 15 : 7)}
                anchorStrokeWidth={px(1.5)}
                borderStrokeWidth={px(1.5)}
                rotateAnchorOffset={px(coarsePointer ? 44 : 36)}
                borderStroke="#404040"
                anchorStroke="#404040"
                anchorFill="#ffffff"
                rotationSnaps={[0, 90, 180, -90]}
                rotationSnapTolerance={4}
                enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
                boundBoxFunc={(oldBox, newBox) =>
                  newBox.width < px(24) || newBox.height < px(24) ? oldBox : newBox
                }
              />
            )}
          </Layer>
        </Stage>

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-100/80 text-sm text-neutral-500">
            Carregando imagens...
          </div>
        )}
        {tattooStatus === "failed" && (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-100 p-6 text-center text-sm text-red-600">
            Não foi possível carregar a imagem desta tatuagem. Volte e escolha outra.
          </div>
        )}
      </div>
    </div>
  );
}
