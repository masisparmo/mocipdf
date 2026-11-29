import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { ZOOM_MAX, ZOOM_MIN, clamp } from '../constants/editor';
import type { ZoomAnchor } from '../types/editor';

interface UsePinchZoomOptions {
  scrollContainerRef: RefObject<HTMLElement | null>;
  stackRef: RefObject<HTMLElement | null>;
  zoom: number;
  isPinchingRef: RefObject<boolean>;
  onPreviewZoomChange: (previewZoom: number | null) => void;
  onCommitZoom: (nextZoom: number, anchor: ZoomAnchor) => void;
  onPinchStart?: () => void;
}

function getTouchDistance(t1: Touch, t2: Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

/**
 * Encapsulates 2-finger pinch-to-zoom on touch screens with smooth GPU-accelerated
 * CSS transform preview and focal-point scroll preservation on gesture end.
 */
export function usePinchZoom({
  scrollContainerRef,
  stackRef,
  zoom,
  isPinchingRef,
  onPreviewZoomChange,
  onCommitZoom,
  onPinchStart,
}: UsePinchZoomOptions): void {
  const latestZoomRef = useRef(zoom);
  latestZoomRef.current = zoom;

  const callbacksRef = useRef({ onPreviewZoomChange, onCommitZoom, onPinchStart });
  callbacksRef.current = { onPreviewZoomChange, onCommitZoom, onPinchStart };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let startDist = 0;
    let startZoom = 1;
    let previewScale = 1;
    let midX = 0;
    let midY = 0;
    let contentX = 0;
    let contentY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;

      callbacksRef.current.onPinchStart?.();

      const rect = container.getBoundingClientRect();
      midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      contentX = container.scrollLeft + midX;
      contentY = container.scrollTop + midY;

      isPinchingRef.current = true;
      startDist = Math.max(10, getTouchDistance(e.touches[0], e.touches[1]));
      startZoom = latestZoomRef.current;
      previewScale = 1;

      if (stackRef.current) {
        stackRef.current.style.transformOrigin = `${contentX}px ${contentY}px`;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPinchingRef.current || e.touches.length !== 2) return;
      e.preventDefault();

      const curDist = getTouchDistance(e.touches[0], e.touches[1]);
      const targetZoom = clamp(startZoom * (curDist / startDist), ZOOM_MIN, ZOOM_MAX);
      previewScale = targetZoom / latestZoomRef.current;

      if (stackRef.current) {
        stackRef.current.style.transform = `scale(${previewScale.toFixed(4)})`;
      }
      callbacksRef.current.onPreviewZoomChange(targetZoom);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isPinchingRef.current || e.touches.length >= 2) return;
      isPinchingRef.current = false;

      const oldZoom = latestZoomRef.current;
      const finalZoom = clamp(Math.round(oldZoom * previewScale * 100) / 100, ZOOM_MIN, ZOOM_MAX);

      if (stackRef.current) {
        stackRef.current.style.transform = '';
        stackRef.current.style.transformOrigin = 'center top';
      }
      callbacksRef.current.onPreviewZoomChange(null);

      if (Math.abs(finalZoom - oldZoom) >= 0.02) {
        callbacksRef.current.onCommitZoom(finalZoom, {
          viewX: midX,
          viewY: midY,
          contentX,
          contentY,
        });
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);
    container.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [scrollContainerRef, stackRef, isPinchingRef]);
}
