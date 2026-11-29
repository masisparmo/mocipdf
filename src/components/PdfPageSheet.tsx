import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { RenderTask } from 'pdfjs-dist';
import {
  BASE_CANVAS_WIDTH,
  DRAG_THRESHOLD_PX,
  MIN_POINT_DIST_SQ,
  clamp,
} from '../constants/editor';
import type {
  AnnotationItem,
  DocumentSession,
  ImageAnnotation,
  NormalizedPoint,
  PageDimension,
  PendingTextState,
  StrokeAnnotation,
  TextAnnotation,
  ToolType,
} from '../types/editor';
import {
  drawCommittedImages,
  drawCommittedInkAndText,
  drawIncrementalStrokeSegment,
  drawSelectionOverlay,
  getScaledFontPx,
  hitTestImageAnnotation,
  hitTestTextAnnotation,
} from '../utils/canvasRenderer';
import { renderDemoWorksheet } from '../utils/demoWorksheet';
import { preloadAnnotationImages } from '../utils/imageCache';
import { FloatingTextEditor } from './FloatingTextEditor';
import { ImageTransformOverlay } from './ImageTransformOverlay';

interface PdfPageSheetProps {
  session: DocumentSession;
  pageNum: number;
  dimension: PageDimension;
  zoom: number;
  isVisible: boolean;
  tool: ToolType;
  color: string;
  size: number;
  stylusOnly: boolean;
  annotations: readonly AnnotationItem[];
  selectedTextId: string | null;
  selectedImageId: string | null;
  pendingText: PendingTextState | null;
  isPinchingRef: RefObject<boolean>;
  pinchCancelToken: number;
  scrollContainerRef: RefObject<HTMLElement | null>;
  registerSheetElement: (pageNum: number, el: HTMLDivElement | null) => void;
  onActivatePage: (pageNum: number) => void;
  onAddAnnotation: (pageNum: number, item: AnnotationItem) => void;
  onMoveTextPreview: (pageNum: number, id: string, x: number, y: number) => void;
  onCommitTextMove: (pageNum: number, snapshotBeforeDrag: AnnotationItem[]) => void;
  onTransformImagePreview: (
    pageNum: number,
    id: string,
    rect: { x: number; y: number; w: number; h: number },
  ) => void;
  onCommitImageTransform: (pageNum: number, snapshotBeforeTransform: AnnotationItem[]) => void;
  onDeleteImage: (pageNum: number, id: string) => void;
  onSelectText: (pageNum: number, textItem: TextAnnotation | null) => void;
  onSelectImage: (pageNum: number, imageItem: ImageAnnotation | null) => void;
  onOpenTextEditor: (pending: PendingTextState) => void;
  onConfirmTextEditor: (text: string, canvasWidth: number, canvasHeight: number) => void;
  onDeleteTextEditor: () => void;
  onCancelTextEditor: () => void;
}

interface ActiveTextDrag {
  id: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  moved: boolean;
  snapshotBeforeDrag: AnnotationItem[];
}

interface ActivePanState {
  startClientX: number;
  startClientY: number;
  startScrollLeft: number;
  startScrollTop: number;
}

function getNormalizedPoint(el: HTMLElement, clientX: number, clientY: number): NormalizedPoint {
  const rect = el.getBoundingClientRect();
  return {
    x: clamp((clientX - rect.left) / rect.width, 0, 1),
    y: clamp((clientY - rect.top) / rect.height, 0, 1),
  };
}

function createAnnotationId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const PdfPageSheet = memo(function PdfPageSheet({
  session,
  pageNum,
  dimension,
  zoom,
  isVisible,
  tool,
  color,
  size,
  stylusOnly,
  annotations,
  selectedTextId,
  selectedImageId,
  pendingText,
  isPinchingRef,
  pinchCancelToken,
  scrollContainerRef,
  registerSheetElement,
  onActivatePage,
  onAddAnnotation,
  onMoveTextPreview,
  onCommitTextMove,
  onTransformImagePreview,
  onCommitImageTransform,
  onDeleteImage,
  onSelectText,
  onSelectImage,
  onOpenTextEditor,
  onConfirmTextEditor,
  onDeleteTextEditor,
  onCancelTextEditor,
}: PdfPageSheetProps) {
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const committedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeRef = useRef<StrokeAnnotation | null>(null);
  const activeTextDragRef = useRef<ActiveTextDrag | null>(null);
  const activePanRef = useRef<ActivePanState | null>(null);

  const [isPanning, setIsPanning] = useState(false);

  const cssWidth = Math.round(dimension.w * zoom);
  const cssHeight = Math.round(dimension.h * zoom);
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const pixelWidth = Math.round(cssWidth * dpr);
  const pixelHeight = Math.round(cssHeight * dpr);

  const selectedText =
    selectedTextId !== null
      ? (annotations.find(
          (item): item is TextAnnotation => item.type === 'text' && item.id === selectedTextId,
        ) ?? null)
      : null;

  const selectedImage =
    selectedImageId !== null
      ? (annotations.find(
          (item): item is ImageAnnotation => item.type === 'image' && item.id === selectedImageId,
        ) ?? null)
      : null;

  const setWrapperRef = useCallback(
    (node: HTMLDivElement | null) => {
      registerSheetElement(pageNum, node);
    },
    [pageNum, registerSheetElement],
  );

  // Layer 1: Lazy high-DPI PDF / demo worksheet background rendering with RenderTask cancellation
  useEffect(() => {
    if (!isVisible) return;
    const canvas = pdfCanvasRef.current;
    if (!canvas) return;

    canvas.width = pixelWidth;
    canvas.height = pixelHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;

    if (session.mode === 'pdf' && session.pdfDoc) {
      session.pdfDoc
        .getPage(pageNum)
        .then((page) => {
          if (cancelled) return;
          const viewport = page.getViewport({ scale: zoom * dpr });
          renderTask = page.render({ canvasContext: ctx, viewport, canvas });
          return renderTask.promise;
        })
        .catch((err: unknown) => {
          const isCancelErr =
            err instanceof Error &&
            (err.name === 'RenderingCancelledException' ||
              err.message.includes('Rendering cancelled'));
          if (!isCancelErr && !cancelled) {
            console.error(`Gagal merender halaman ${pageNum}:`, err);
          }
        });
    } else {
      renderDemoWorksheet(ctx, pixelWidth, pixelHeight);
    }

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [isVisible, session.id, session.mode, session.pdfDoc, pageNum, zoom, dpr, pixelWidth, pixelHeight]);

  // Layer 2: Dedicated pasted-image layer (kept below ink/eraser so erasing strokes never damages images)
  useEffect(() => {
    const canvas = imageCanvasRef.current;
    if (!canvas) return;

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    drawCommittedImages(ctx, annotations, pixelWidth, pixelHeight);

    const hasImages = annotations.some((item) => item.type === 'image');
    if (hasImages) {
      void preloadAnnotationImages(annotations).then(() => {
        if (!cancelled) {
          drawCommittedImages(ctx, annotations, pixelWidth, pixelHeight);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [annotations, pixelWidth, pixelHeight]);

  // Layer 3: Committed strokes and text annotations
  useEffect(() => {
    const canvas = committedCanvasRef.current;
    if (!canvas) return;

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCommittedInkAndText(ctx, annotations, pixelWidth, pixelHeight);
  }, [annotations, pixelWidth, pixelHeight]);

  // Layer 4: Live active stroke, text selection frame, and pending text anchor
  useEffect(() => {
    const canvas = liveCanvasRef.current;
    if (!canvas) return;

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawSelectionOverlay(ctx, pixelWidth, pixelHeight, {
      selectedText,
      pendingAnchor: pendingText && pendingText.editId === null ? { x: pendingText.x, y: pendingText.y } : null,
      activeStroke: activeStrokeRef.current?.type === 'highlighter' ? activeStrokeRef.current : null,
    });
  }, [pixelWidth, pixelHeight, selectedText, pendingText]);

  // Cancel any in-progress stroke cleanly when a 2-finger pinch gesture begins
  useEffect(() => {
    if (pinchCancelToken === 0) return;
    if (!activeStrokeRef.current) return;

    const wasEraser = activeStrokeRef.current.type === 'eraser';
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;

    if (wasEraser && committedCanvasRef.current) {
      const ctx = committedCanvasRef.current.getContext('2d');
      if (ctx) drawCommittedInkAndText(ctx, annotations, pixelWidth, pixelHeight);
    }

    if (liveCanvasRef.current) {
      const lctx = liveCanvasRef.current.getContext('2d');
      if (lctx) {
        drawSelectionOverlay(lctx, pixelWidth, pixelHeight, { selectedText });
      }
    }
  }, [pinchCancelToken, annotations, pixelWidth, pixelHeight, selectedText]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isPinchingRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const liveCanvas = liveCanvasRef.current;
    const committedCanvas = committedCanvasRef.current;
    if (!liveCanvas || !committedCanvas) return;

    const pos = getNormalizedPoint(liveCanvas, e.clientX, e.clientY);

    // Allow selecting, dragging, or editing existing text annotations in Pointer or Text mode
    if (tool === 'pointer' || tool === 'text') {
      const hitCtx = committedCanvas.getContext('2d');
      const hitText = hitCtx
        ? hitTestTextAnnotation(hitCtx, annotations, pos.x, pos.y, pixelWidth, pixelHeight)
        : null;

      if (hitText) {
        e.preventDefault();
        onCancelTextEditor();
        onActivatePage(pageNum);
        onSelectText(pageNum, hitText);

        activeTextDragRef.current = {
          id: hitText.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: hitText.x,
          origY: hitText.y,
          moved: false,
          snapshotBeforeDrag: annotations.slice(),
        };
        activePointerIdRef.current = e.pointerId;
        liveCanvas.setPointerCapture(e.pointerId);
        return;
      }

      if (selectedTextId !== null) {
        onSelectText(pageNum, null);
      }
    }

    // In Pointer mode, tapping an image selects it so user can immediately drag or resize it
    if (tool === 'pointer') {
      const hitImage = hitTestImageAnnotation(annotations, pos.x, pos.y);
      if (hitImage) {
        e.preventDefault();
        onCancelTextEditor();
        onActivatePage(pageNum);
        onSelectImage(pageNum, hitImage);
        return;
      }

      if (selectedImageId !== null) {
        onSelectImage(pageNum, null);
      }

      // Pointer mode on empty space: desktop mouse pans; touch/stylus uses native scroll
      if (e.pointerType === 'mouse' && e.button === 0 && scrollContainerRef.current) {
        e.preventDefault();
        activePanRef.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startScrollLeft: scrollContainerRef.current.scrollLeft,
          startScrollTop: scrollContainerRef.current.scrollTop,
        };
        activePointerIdRef.current = e.pointerId;
        setIsPanning(true);
        liveCanvas.setPointerCapture(e.pointerId);
      }
      return;
    }

    // Deselect image when starting to draw or place text
    if (selectedImageId !== null) {
      onSelectImage(pageNum, null);
    }

    // Palm rejection: ignore finger touches when stylus-only mode is enabled
    if (stylusOnly && e.pointerType === 'touch') {
      return;
    }

    onActivatePage(pageNum);

    if (tool === 'text') {
      e.preventDefault();
      onOpenTextEditor({
        pageNum,
        x: pos.x,
        y: pos.y,
        editId: null,
        initialText: '',
      });
      return;
    }

    // Begin freehand stroke (pen, highlighter, eraser)
    e.preventDefault();
    liveCanvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;

    let strokeSize = size;
    if (e.pointerType === 'pen' && e.pressure > 0 && e.pressure < 1) {
      strokeSize = Math.max(1.5, size * (0.65 + e.pressure * 0.7));
    }

    const stroke: StrokeAnnotation = {
      id: createAnnotationId(),
      type: tool,
      color,
      size: strokeSize,
      points: [pos],
    };
    activeStrokeRef.current = stroke;

    if (tool === 'eraser') {
      const cCtx = committedCanvas.getContext('2d');
      if (cCtx) drawIncrementalStrokeSegment(cCtx, stroke, pixelWidth, pixelHeight);
    } else if (tool === 'pen') {
      const lCtx = liveCanvas.getContext('2d');
      if (lCtx) drawIncrementalStrokeSegment(lCtx, stroke, pixelWidth, pixelHeight);
    } else {
      const lCtx = liveCanvas.getContext('2d');
      if (lCtx) {
        drawSelectionOverlay(lCtx, pixelWidth, pixelHeight, {
          selectedText,
          activeStroke: stroke,
        });
      }
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isPinchingRef.current || e.pointerId !== activePointerIdRef.current) return;

    const liveCanvas = liveCanvasRef.current;
    if (!liveCanvas) return;

    // 1. Text dragging
    const drag = activeTextDragRef.current;
    if (drag) {
      e.preventDefault();
      const dxPx = e.clientX - drag.startClientX;
      const dyPx = e.clientY - drag.startClientY;

      if (!drag.moved && Math.hypot(dxPx, dyPx) > DRAG_THRESHOLD_PX) {
        drag.moved = true;
      }

      if (drag.moved) {
        const rect = liveCanvas.getBoundingClientRect();
        const nextX = clamp(drag.origX + dxPx / rect.width, 0.01, 0.96);
        const nextY = clamp(drag.origY + dyPx / rect.height, 0.01, 0.96);
        onMoveTextPreview(pageNum, drag.id, nextX, nextY);
      }
      return;
    }

    // 2. Desktop mouse drag-to-pan
    const pan = activePanRef.current;
    if (pan && scrollContainerRef.current) {
      e.preventDefault();
      scrollContainerRef.current.scrollLeft = pan.startScrollLeft - (e.clientX - pan.startClientX);
      scrollContainerRef.current.scrollTop = pan.startScrollTop - (e.clientY - pan.startClientY);
      return;
    }

    // 3. Active freehand stroke
    const stroke = activeStrokeRef.current;
    if (!stroke) return;

    e.preventDefault();
    const pos = getNormalizedPoint(liveCanvas, e.clientX, e.clientY);
    const prev = stroke.points[stroke.points.length - 1];
    const dx = pos.x - prev.x;
    const dy = pos.y - prev.y;
    if (dx * dx + dy * dy <= MIN_POINT_DIST_SQ) return;

    stroke.points.push(pos);

    if (stroke.type === 'eraser') {
      const cCtx = committedCanvasRef.current?.getContext('2d');
      if (cCtx) drawIncrementalStrokeSegment(cCtx, stroke, pixelWidth, pixelHeight);
    } else if (stroke.type === 'pen') {
      const lCtx = liveCanvas.getContext('2d');
      if (lCtx) drawIncrementalStrokeSegment(lCtx, stroke, pixelWidth, pixelHeight);
    } else {
      const lCtx = liveCanvas.getContext('2d');
      if (lCtx) {
        drawSelectionOverlay(lCtx, pixelWidth, pixelHeight, {
          selectedText,
          activeStroke: stroke,
        });
      }
    }
  };

  const finishPointerInteraction = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    activePointerIdRef.current = null;

    // 1. Complete text tap or drag
    const drag = activeTextDragRef.current;
    if (drag) {
      activeTextDragRef.current = null;
      if (!drag.moved) {
        const textItem = annotations.find(
          (item): item is TextAnnotation => item.type === 'text' && item.id === drag.id,
        );
        if (textItem) {
          onOpenTextEditor({
            pageNum,
            x: textItem.x,
            y: textItem.y,
            editId: textItem.id,
            initialText: textItem.text,
          });
        }
      } else {
        onCommitTextMove(pageNum, drag.snapshotBeforeDrag);
      }
      return;
    }

    // 2. Complete mouse pan
    if (activePanRef.current) {
      activePanRef.current = null;
      setIsPanning(false);
      return;
    }

    // 3. Commit freehand stroke
    const stroke = activeStrokeRef.current;
    if (stroke) {
      activeStrokeRef.current = null;

      if ((stroke.type === 'pen' || stroke.type === 'highlighter') && liveCanvasRef.current) {
        const lCtx = liveCanvasRef.current.getContext('2d');
        if (lCtx) drawSelectionOverlay(lCtx, pixelWidth, pixelHeight, { selectedText });
      }

      onAddAnnotation(pageNum, stroke);
    }
  };

  const touchActionClass =
    tool === 'pointer' || stylusOnly ? 'touch-pan-x touch-pan-y' : 'touch-none';

  let cursorClass = 'cursor-crosshair';
  if (tool === 'pointer') {
    cursorClass = isPanning ? 'cursor-grabbing' : 'cursor-grab';
  } else if (tool === 'pen') {
    cursorClass = 'cursor-tool-pen';
  } else if (tool === 'highlighter') {
    cursorClass = 'cursor-tool-highlighter';
  } else if (tool === 'text') {
    cursorClass = 'cursor-text';
  } else if (tool === 'eraser') {
    cursorClass = 'cursor-cell';
  }

  return (
    <div
      ref={setWrapperRef}
      data-page={pageNum}
      style={{ width: cssWidth, height: cssHeight }}
      className="relative shrink-0 bg-white rounded-md select-none shadow-[0_10px_28px_rgba(15,23,42,0.13),0_2px_6px_rgba(15,23,42,0.08)]"
    >
      <div className="relative w-full h-full rounded-md overflow-hidden">
        {session.totalPages > 1 && (
          <div className="pointer-events-none absolute top-2 right-2.5 z-10 rounded-full bg-slate-900/65 px-2 py-0.5 font-mono tabular-nums text-[11px] font-bold text-white">
            {pageNum} / {session.totalPages}
          </div>
        )}

        {/* Layer 1: Rendered PDF page or demo worksheet */}
        <canvas ref={pdfCanvasRef} className="block w-full h-full" />

        {/* Layer 2: Pasted images */}
        <canvas
          ref={imageCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full"
        />

        {/* Layer 3: Committed strokes and text */}
        <canvas
          ref={committedCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full"
        />

        {/* Layer 4: Live active stroke, selection frame, and pointer input */}
        <canvas
          ref={liveCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerInteraction}
          onPointerCancel={finishPointerInteraction}
          className={`absolute inset-0 w-full h-full ${touchActionClass} ${cursorClass}`}
        />
      </div>

      {/* Selected image drag & corner resize handles (only active in pointer mode) */}
      {selectedImage && tool === 'pointer' && (
        <ImageTransformOverlay
          item={selectedImage}
          sheetWidth={cssWidth}
          sheetHeight={cssHeight}
          pageAnnotations={annotations}
          onTransformPreview={(rect) => onTransformImagePreview(pageNum, selectedImage.id, rect)}
          onCommitTransform={(snapshot) => onCommitImageTransform(pageNum, snapshot)}
          onDelete={() => onDeleteImage(pageNum, selectedImage.id)}
        />
      )}

      {/* In-page floating text editor */}
      {pendingText && (
        <FloatingTextEditor
          pending={pendingText}
          sheetWidth={cssWidth}
          sheetHeight={cssHeight}
          onConfirm={(text) => {
            const w = pixelWidth || BASE_CANVAS_WIDTH;
            const h = pixelHeight || Math.round(dimension.h);
            onConfirmTextEditor(text, w, h);
          }}
          onDelete={onDeleteTextEditor}
          onCancel={onCancelTextEditor}
        />
      )}
    </div>
  );
});

export function computeCenteredTextY(
  anchorY: number,
  size: number,
  canvasWidth: number,
  canvasHeight: number,
): number {
  const pxFont = getScaledFontPx(size, canvasWidth);
  return Math.max(0.005, anchorY - (pxFont * 0.55) / canvasHeight);
}
