import { BASE_CANVAS_WIDTH } from '../constants/editor';
import type {
  AnnotationItem,
  ImageAnnotation,
  NormalizedPoint,
  StrokeAnnotation,
  TextAnnotation,
  TextBoundingBox,
} from '../types/editor';
import { getCachedImage } from './imageCache';

const FONT_FAMILY = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getScaledFontPx(size: number, canvasWidth: number): number {
  const scaleFactor = canvasWidth / BASE_CANVAS_WIDTH;
  return Math.max(14, size * 3.5 + 8) * scaleFactor;
}

export function getTextBoundingBox(
  ctx: CanvasRenderingContext2D,
  item: TextAnnotation,
  w: number,
  h: number,
): TextBoundingBox {
  const scaleFactor = w / BASE_CANVAS_WIDTH;
  const px = getScaledFontPx(item.size, w);

  ctx.save();
  ctx.font = `700 ${px}px ${FONT_FAMILY}`;
  const textWidth = Math.max(24 * scaleFactor, ctx.measureText(item.text).width);
  ctx.restore();

  const pad = 8 * scaleFactor;
  return {
    x: item.x * w - pad,
    y: item.y * h - pad * 0.5,
    w: textWidth + pad * 2,
    h: px * 1.25 + pad,
  };
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

export function getTextBoundingBoxCss(
  item: TextAnnotation,
  sheetWidth: number,
  sheetHeight: number,
): TextBoundingBox {
  if (!sharedMeasureCtx && typeof document !== 'undefined') {
    sharedMeasureCtx = document.createElement('canvas').getContext('2d');
  }

  if (sharedMeasureCtx) {
    return getTextBoundingBox(sharedMeasureCtx, item, sheetWidth, sheetHeight);
  }

  const scaleFactor = sheetWidth / BASE_CANVAS_WIDTH;
  const px = getScaledFontPx(item.size, sheetWidth);
  const pad = 8 * scaleFactor;
  return {
    x: item.x * sheetWidth - pad,
    y: item.y * sheetHeight - pad * 0.5,
    w: Math.max(24 * scaleFactor, item.text.length * px * 0.62) + pad * 2,
    h: px * 1.25 + pad,
  };
}

export function hitTestTextAnnotation(
  ctx: CanvasRenderingContext2D,
  items: readonly AnnotationItem[],
  normX: number,
  normY: number,
  w: number,
  h: number,
): TextAnnotation | null {
  const px = normX * w;
  const py = normY * h;

  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.type !== 'text') continue;
    const box = getTextBoundingBox(ctx, item, w, h);
    if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) {
      return item;
    }
  }
  return null;
}

export function hitTestImageAnnotation(
  items: readonly AnnotationItem[],
  normX: number,
  normY: number,
): ImageAnnotation | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.type !== 'image') continue;
    if (
      normX >= item.x &&
      normX <= item.x + item.w &&
      normY >= item.y &&
      normY <= item.y + item.h
    ) {
      return item;
    }
  }
  return null;
}

function applyStrokeStyle(
  ctx: CanvasRenderingContext2D,
  stroke: Pick<StrokeAnnotation, 'type' | 'color' | 'size'>,
  canvasWidth: number,
): void {
  const scaleFactor = canvasWidth / BASE_CANVAS_WIDTH;

  if (stroke.type === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = stroke.size * 2.6 * scaleFactor;
  } else if (stroke.type === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size * 2.8 * scaleFactor;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size * scaleFactor;
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export function drawAnnotationItem(
  ctx: CanvasRenderingContext2D,
  item: AnnotationItem,
  w: number,
  h: number,
): void {
  ctx.save();

  if (item.type === 'image') {
    const img = getCachedImage(item.src);
    if (img) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, item.x * w, item.y * h, item.w * w, item.h * h);
    }
    ctx.restore();
    return;
  }

  if (item.type === 'text') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = item.color;
    const px = getScaledFontPx(item.size, w);
    ctx.font = `700 ${px}px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    ctx.fillText(item.text, item.x * w, item.y * h);
    ctx.restore();
    return;
  }

  const pts = item.points;
  if (pts.length === 0) {
    ctx.restore();
    return;
  }

  applyStrokeStyle(ctx, item, w);

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = ((pts[i].x + pts[i + 1].x) / 2) * w;
    const midY = ((pts[i].y + pts[i + 1].y) / 2) * h;
    ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * w, last.y * h);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws only the newest incremental quadratic segment of an active stroke in O(1) time.
 * Used for opaque tools (pen, eraser) so long pages stay 60-120Hz smooth without full-canvas redraws.
 */
export function drawIncrementalStrokeSegment(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeAnnotation,
  w: number,
  h: number,
): void {
  const pts = stroke.points;
  const count = pts.length;
  if (count === 0) return;

  ctx.save();
  applyStrokeStyle(ctx, stroke, w);

  if (count === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (count === 2) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    const midX = ((pts[0].x + pts[1].x) / 2) * w;
    const midY = ((pts[0].y + pts[1].y) / 2) * h;
    ctx.lineTo(midX, midY);
    ctx.stroke();
  } else {
    const p0 = pts[count - 3];
    const p1 = pts[count - 2];
    const p2 = pts[count - 1];
    const prevMidX = ((p0.x + p1.x) / 2) * w;
    const prevMidY = ((p0.y + p1.y) / 2) * h;
    const nextMidX = ((p1.x + p2.x) / 2) * w;
    const nextMidY = ((p1.y + p2.y) / 2) * h;

    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.quadraticCurveTo(p1.x * w, p1.y * h, nextMidX, nextMidY);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: {
    selectedText?: TextAnnotation | null;
    pendingAnchor?: NormalizedPoint | null;
    activeStroke?: StrokeAnnotation | null;
  },
): void {
  ctx.clearRect(0, 0, w, h);

  if (options.activeStroke) {
    drawAnnotationItem(ctx, options.activeStroke, w, h);
  }

  if (options.selectedText) {
    const box = getTextBoundingBox(ctx, options.selectedText, w, h);
    ctx.save();
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = Math.max(2, (w / BASE_CANVAS_WIDTH) * 2);
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  if (options.pendingAnchor) {
    const ax = options.pendingAnchor.x * w;
    const ay = options.pendingAnchor.y * h;
    const radius = Math.max(4, (w / BASE_CANVAS_WIDTH) * 5);

    ctx.save();
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(ax, ay, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, (w / BASE_CANVAS_WIDTH) * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws only image annotations onto a dedicated layer so strokes and eraser never
 * accidentally punch transparent holes through pasted photos.
 */
export function drawCommittedImages(
  ctx: CanvasRenderingContext2D,
  items: readonly AnnotationItem[],
  w: number,
  h: number,
): void {
  ctx.clearRect(0, 0, w, h);
  for (const item of items) {
    if (item.type === 'image') {
      drawAnnotationItem(ctx, item, w, h);
    }
  }
}

/**
 * Draws committed strokes and text annotations (everything except images).
 */
export function drawCommittedInkAndText(
  ctx: CanvasRenderingContext2D,
  items: readonly AnnotationItem[],
  w: number,
  h: number,
): void {
  ctx.clearRect(0, 0, w, h);
  for (const item of items) {
    if (item.type !== 'image') {
      drawAnnotationItem(ctx, item, w, h);
    }
  }
}

/**
 * Composites images underneath strokes/text onto a single export canvas cleanly.
 */
export function drawAllAnnotationsComposite(
  ctx: CanvasRenderingContext2D,
  items: readonly AnnotationItem[],
  w: number,
  h: number,
): void {
  drawCommittedImages(ctx, items, w, h);

  const hasInkOrText = items.some((it) => it.type !== 'image');
  if (!hasInkOrText) return;

  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = w;
  inkCanvas.height = h;
  const inkCtx = inkCanvas.getContext('2d');
  if (!inkCtx) return;

  drawCommittedInkAndText(inkCtx, items, w, h);
  ctx.drawImage(inkCanvas, 0, 0);
}
