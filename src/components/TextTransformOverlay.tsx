import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { DRAG_THRESHOLD_PX, clamp } from '../constants/editor';
import type { AnnotationItem, TextAnnotation } from '../types/editor';
import { getTextBoundingBoxCss } from '../utils/canvasRenderer';

interface TextTransformOverlayProps {
  item: TextAnnotation;
  isSelected: boolean;
  sheetWidth: number;
  sheetHeight: number;
  pageAnnotations: readonly AnnotationItem[];
  onSelect: () => void;
  onMovePreview: (x: number, y: number) => void;
  onCommitMove: (snapshotBeforeDrag: AnnotationItem[]) => void;
  onTapToEdit: () => void;
}

interface ActiveTextDrag {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  moved: boolean;
  snapshot: AnnotationItem[];
}

/**
 * Interactive overlay positioned pixel-for-pixel over a text annotation.
 * Uses `touch-action: none` + non-passive touchmove prevention so dragging text
 * never scrolls or shifts the underlying PDF page on mobile, tablet, or desktop.
 */
export function TextTransformOverlay({
  item,
  isSelected,
  sheetWidth,
  sheetHeight,
  pageAnnotations,
  onSelect,
  onMovePreview,
  onCommitMove,
  onTapToEdit,
}: TextTransformOverlayProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveTextDrag | null>(null);

  // Prevent iOS/mobile Safari scroll/bounce while dragging this text element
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

  const box = getTextBoundingBoxCss(item, sheetWidth, sheetHeight);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect();

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      moved: false,
      snapshot: pageAnnotations.slice(),
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    e.preventDefault();

    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dxPx, dyPx) > DRAG_THRESHOLD_PX) {
      drag.moved = true;
    }

    if (drag.moved && sheetWidth > 0 && sheetHeight > 0) {
      const nextX = clamp(drag.origX + dxPx / sheetWidth, 0.01, 0.96);
      const nextY = clamp(drag.origY + dyPx / sheetHeight, 0.01, 0.96);
      onMovePreview(nextX, nextY);
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;

    if (!drag.moved) {
      onTapToEdit();
    } else {
      onCommitMove(drag.snapshot);
    }
  };

  return (
    <div
      ref={boxRef}
      role="button"
      tabIndex={-1}
      aria-label={`Geser atau edit teks: ${item.text}`}
      style={{
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      className={`absolute z-20 touch-none select-none cursor-move rounded-xs transition-colors ${
        isSelected
          ? 'border-2 border-dashed border-teal-700 bg-teal-600/5'
          : 'border border-transparent hover:border-teal-600/45 hover:bg-teal-600/5'
      }`}
    />
  );
}
