import { clamp } from '../constants/editor';
import type { AnnotationItem, ImageAnnotation, PageDimension } from '../types/editor';

const MAX_STORED_IMAGE_EDGE = 1600;
const MAX_INITIAL_WIDTH_RATIO = 0.34;
const MAX_INITIAL_HEIGHT_RATIO = 0.28;
const MIN_INITIAL_EDGE_PX = 84;

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string): HTMLImageElement | null {
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return cached;
  }
  return null;
}

export function preloadImage(src: string): Promise<HTMLImageElement> {
  const existing = getCachedImage(src);
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error('Gagal memuat gambar.'));
    };
    img.src = src;
  });
}

export async function preloadAnnotationImages(items: readonly AnnotationItem[]): Promise<void> {
  const imageItems = items.filter((item): item is ImageAnnotation => item.type === 'image');
  if (imageItems.length === 0) return;
  await Promise.all(imageItems.map((item) => preloadImage(item.src).catch(() => null)));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Format gambar tidak didukung.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Downsamples overly large camera/high-res photos to keep rendering & PDF export fast,
 * while preserving PNG/WebP transparency cleanly.
 */
async function optimizeImageSource(
  file: File,
  rawImg: HTMLImageElement,
): Promise<{ src: string; width: number; height: number }> {
  const origW = rawImg.naturalWidth || 1;
  const origH = rawImg.naturalHeight || 1;
  const longestEdge = Math.max(origW, origH);

  if (longestEdge <= MAX_STORED_IMAGE_EDGE) {
    return { src: rawImg.src, width: origW, height: origH };
  }

  const ratio = MAX_STORED_IMAGE_EDGE / longestEdge;
  const targetW = Math.max(1, Math.round(origW * ratio));
  const targetH = Math.max(1, Math.round(origH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { src: rawImg.src, width: origW, height: origH };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(rawImg, 0, 0, targetW, targetH);

  const keepPng = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';
  const outputSrc = keepPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
  await preloadImage(outputSrc);
  return { src: outputSrc, width: targetW, height: targetH };
}

export interface PreparedImagePlacement {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  x: number;
  y: number;
  w: number;
  h: number;
  wasAutoScaledDown: boolean;
}

/**
 * Loads an image file and computes an ergonomic initial placement on the target PDF page.
 * Large images are automatically scaled down to fit cleanly without covering the page.
 */
export async function prepareImageForPage(
  file: File,
  pageDim: PageDimension,
  preferredCenterY = 0.35,
): Promise<PreparedImagePlacement> {
  const dataUrl = await readFileAsDataUrl(file);
  const rawImg = await preloadImage(dataUrl);
  const optimized = await optimizeImageSource(file, rawImg);

  const pageW = Math.max(1, pageDim.w);
  const pageH = Math.max(1, pageDim.h);
  const maxW = pageW * MAX_INITIAL_WIDTH_RATIO;
  const maxH = pageH * MAX_INITIAL_HEIGHT_RATIO;

  let displayW = optimized.width;
  let displayH = optimized.height;
  let wasAutoScaledDown = false;

  if (displayW > maxW || displayH > maxH) {
    const scale = Math.min(maxW / displayW, maxH / displayH);
    displayW *= scale;
    displayH *= scale;
    wasAutoScaledDown = true;
  }

  // Ensure very small stickers remain easy to grab and resize
  const currentMaxEdge = Math.max(displayW, displayH);
  if (currentMaxEdge < MIN_INITIAL_EDGE_PX && currentMaxEdge > 0) {
    const upScale = Math.min(MIN_INITIAL_EDGE_PX / currentMaxEdge, maxW / displayW, maxH / displayH);
    displayW *= upScale;
    displayH *= upScale;
  }

  const normW = clamp(displayW / pageW, 0.05, 0.85);
  const normH = clamp(displayH / pageH, 0.05, 0.85);
  const x = clamp(0.5 - normW / 2, 0.03, 0.97 - normW);
  const y = clamp(preferredCenterY - normH / 2, 0.03, 0.97 - normH);

  return {
    src: optimized.src,
    naturalWidth: optimized.width,
    naturalHeight: optimized.height,
    x,
    y,
    w: normW,
    h: normH,
    wasAutoScaledDown,
  };
}
