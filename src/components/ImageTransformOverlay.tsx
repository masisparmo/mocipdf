import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { clamp } from '../constants/editor';
import type { AnnotationItem, ImageAnnotation } from '../types/editor';

type CornerHandle = 'nw' | 'ne' | 'sw' | 'se';

interface ImageTransformOverlayProps {
  item: ImageAnnotation;
  sheetWidth: number;
  sheetHeight: number;
  pageAnnotations: readonly AnnotationItem[];
  onTransformPreview: (rect: { x: number; y: number; w: number; h: number }) => void;
  onCommitTransform: (snapshotBeforeTransform: AnnotationItem[]) => void;
  onDelete: () => void;
}

interface ActiveGesture {
  mode: 'move' | CornerHandle;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origLeft: number;
  origTop: number;
  origW: number;
  origH: number;
  aspect: number;
  changed: boolean;
  snapshot: AnnotationItem[];
}

const MIN_EDGE_PX = 28;

const HANDLE_SPECS: readonly {
  corner: CornerHandle;
  positionClass: string;
  cursorClass: string;
  label: string;
}[] = [
  {
    corner: 'nw',
    positionClass: '-top-2.5 -left-2.5',
    cursorClass: 'cursor-nwse-resize',
    label: 'Ubah ukuran dari sudut kiri atas',
  },
  {
    corner: 'ne',
    positionClass: '-top-2.5 -right-2.5',
    cursorClass: 'cursor-nesw-resize',
    label: 'Ubah ukuran dari sudut kanan atas',
  },
  {
    corner: 'sw',
    positionClass: '-bottom-2.5 -left-2.5',
    cursorClass: 'cursor-nesw-resize',
    label: 'Ubah ukuran dari sudut kiri bawah',
  },
  {
    corner: 'se',
    positionClass: '-bottom-2.5 -right-2.5',
    cursorClass: 'cursor-nwse-resize',
    label: 'Ubah ukuran dari sudut kanan bawah',
  },
];

export function ImageTransformOverlay({
  item,
  sheetWidth,
  sheetHeight,
  pageAnnotations,
  onTransformPreview,
  onCommitTransform,
  onDelete,
}: ImageTransformOverlayProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;

    const preventTouchScroll = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => el.removeEventListener('touchmove', preventTouchScroll);
  }, []);

  const leftPx = item.x * sheetWidth;
  const topPx = item.y * sheetHeight;
  const widthPx = item.w * sheetWidth;
  const heightPx = item.h * sheetHeight;

  const startGesture = (
    e: ReactPointerEvent<HTMLElement>,
    mode: 'move' | CornerHandle,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    e.currentTarget.setPointerCapture(e.pointerId);

    const aspect =
      item.naturalWidth > 0 && item.naturalHeight > 0
        ? item.naturalWidth / item.naturalHeight
        : Math.max(0.1, widthPx / Math.max(1, heightPx));

    gestureRef.current = {
      mode,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origLeft: leftPx,
      origTop: topPx,
      origW: widthPx,
      origH: heightPx,
      aspect,
      changed: false,
      snapshot: pageAnnotations.slice(),
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.pointerId) return;
    e.stopPropagation();
    e.preventDefault();

    const dx = e.clientX - g.startClientX;
    const dy = e.clientY - g.startClientY;

    if (!g.changed && Math.hypot(dx, dy) > 1.5) {
      g.changed = true;
    }

    if (g.mode === 'move') {
      const nextLeft = clamp(g.origLeft + dx, 0, Math.max(0, sheetWidth - g.origW));
      const nextTop = clamp(g.origTop + dy, 0, Math.max(0, sheetHeight - g.origH));
      onTransformPreview({
        x: nextLeft / sheetWidth,
        y: nextTop / sheetHeight,
        w: item.w,
        h: item.h,
      });
      return;
    }

    // Aspect-ratio locked corner resize anchored at the opposite corner
    const origRight = g.origLeft + g.origW;
    const origBottom = g.origTop + g.origH;

    const dxSign = g.mode === 'ne' || g.mode === 'se' ? 1 : -1;
    const dySign = g.mode === 'sw' || g.mode === 'se' ? 1 : -1;

    const rawW = g.origW + dx * dxSign;
    const rawH = g.origH + dy * dySign;
    const scaleX = rawW / Math.max(1, g.origW);
    const scaleY = rawH / Math.max(1, g.origH);
    const desiredScale = Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY;

    const maxAvailW = dxSign === 1 ? sheetWidth - g.origLeft : origRight;
    const maxAvailH = dySign === 1 ? sheetHeight - g.origTop : origBottom;

    let nextW = Math.max(MIN_EDGE_PX, g.origW * desiredScale);
    let nextH = nextW / g.aspect;

    if (nextH < MIN_EDGE_PX) {
      nextH = MIN_EDGE_PX;
      nextW = nextH * g.aspect;
    }

    if (nextW > maxAvailW) {
      nextW = maxAvailW;
      nextH = nextW / g.aspect;
    }

    if (nextH > maxAvailH) {
      nextH = maxAvailH;
      nextW = nextH * g.aspect;
    }

    const nextLeft = dxSign === 1 ? g.origLeft : origRight - nextW;
    const nextTop = dySign === 1 ? g.origTop : origBottom - nextH;

    onTransformPreview({
      x: clamp(nextLeft / sheetWidth, 0, 1),
      y: clamp(nextTop / sheetHeight, 0, 1),
      w: clamp(nextW / sheetWidth, 0.02, 1),
      h: clamp(nextH / sheetHeight, 0.02, 1),
    });
  };

  const finishGesture = (e: ReactPointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.pointerId) return;
    e.stopPropagation();
    gestureRef.current = null;

    if (g.changed) {
      onCommitTransform(g.snapshot);
    }
  };

  // Place floating delete toolbar above the image, or below if too close to top edge
  const showToolbarBelow = topPx < 40;

  return (
    <div
      ref={boxRef}
      style={{
        left: leftPx,
        top: topPx,
        width: widthPx,
        height: heightPx,
      }}
      onPointerDown={(e) => startGesture(e, 'move')}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={finishGesture}
      className="absolute z-20 border-2 border-dashed border-teal-600 bg-teal-600/5 touch-none cursor-move select-none"
    >
      {/* Floating action bar for quick delete on touch & mouse */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute right-0 ${
          showToolbarBelow ? '-bottom-9' : '-top-9'
        } flex items-center gap-1 bg-white border border-slate-200 rounded-lg shadow-md px-1.5 py-1`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Hapus gambar (Delete)"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer"
        >
          <Trash2 className="w-3 h-3 shrink-0" />
          <span>Hapus</span>
        </button>
      </div>

      {/* 4 aspect-ratio-locked corner resize handles */}
      {HANDLE_SPECS.map((h) => (
        <button
          key={h.corner}
          type="button"
          aria-label={h.label}
          onPointerDown={(e) => startGesture(e, h.corner)}
          onPointerMove={handlePointerMove}
          onPointerUp={finishGesture}
          onPointerCancel={finishGesture}
          className={`absolute ${h.positionClass} ${h.cursorClass} w-5 h-5 flex items-center justify-center touch-none focus-visible:outline-none`}
        >
          <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-teal-700 shadow-sm block" />
        </button>
      ))}
    </div>
  );
}
