import { PDFDocument } from 'pdf-lib';
import type { AnnotationItem, DocumentSession } from '../types/editor';
import { drawAllAnnotationsComposite } from './canvasRenderer';
import { renderDemoWorksheet } from './demoWorksheet';
import { preloadAnnotationImages } from './imageCache';

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Gagal mengonversi kanvas ke PNG.'));
        return;
      }
      const buffer = await blob.arrayBuffer();
      resolve(new Uint8Array(buffer));
    }, 'image/png');
  });
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Renders a single page (background + pasted images + strokes/text without selection chrome)
 * onto a high-resolution offscreen canvas for printing or PNG export.
 */
export async function renderMergedPageCanvas(
  session: DocumentSession,
  pageNum: number,
  annotations: readonly AnnotationItem[],
  exportScale = 2,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Konteks kanvas 2D tidak tersedia.');
  }

  if (session.mode === 'pdf' && session.pdfDoc) {
    const page = await session.pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: exportScale });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  } else {
    const dim = session.pageDims[pageNum] ?? { w: 794, h: 1123 };
    canvas.width = Math.round(dim.w * exportScale);
    canvas.height = Math.round(dim.h * exportScale);
    renderDemoWorksheet(ctx, canvas.width, canvas.height);
  }

  if (annotations.length > 0) {
    await preloadAnnotationImages(annotations);
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = canvas.width;
    overlayCanvas.height = canvas.height;
    const overlayCtx = overlayCanvas.getContext('2d');
    if (overlayCtx) {
      drawAllAnnotationsComposite(overlayCtx, annotations, overlayCanvas.width, overlayCanvas.height);
      ctx.drawImage(overlayCanvas, 0, 0);
    }
  }

  return canvas;
}

export async function exportPageAsPng(
  session: DocumentSession,
  pageNum: number,
  annotations: readonly AnnotationItem[],
): Promise<void> {
  const canvas = await renderMergedPageCanvas(session, pageNum, annotations, 2);
  const bytes = await canvasToPngBytes(canvas);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });
  const baseName = session.fileName.replace(/\.pdf$/i, '');
  triggerBlobDownload(blob, `MociPDF_${baseName}_Hal${pageNum}.png`);
}

export async function exportAnnotatedPdf(
  session: DocumentSession,
  annotationsByPage: Record<number, readonly AnnotationItem[]>,
): Promise<void> {
  let pdfDocOut: PDFDocument;

  if (session.mode === 'pdf' && session.pdfBytes) {
    pdfDocOut = await PDFDocument.load(session.pdfBytes);
    const pages = pdfDocOut.getPages();

    for (let pageNum = 1; pageNum <= pages.length; pageNum++) {
      const items = annotationsByPage[pageNum];
      if (!items || items.length === 0) continue;

      await preloadAnnotationImages(items);

      const page = pages[pageNum - 1];
      const { width, height } = page.getSize();
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.round(width * 2);
      offscreen.height = Math.round(height * 2);

      const octx = offscreen.getContext('2d');
      if (!octx) continue;

      drawAllAnnotationsComposite(octx, items, offscreen.width, offscreen.height);
      const pngBytes = await canvasToPngBytes(offscreen);
      const pngImage = await pdfDocOut.embedPng(pngBytes);
      page.drawImage(pngImage, { x: 0, y: 0, width, height });
    }
  } else {
    pdfDocOut = await PDFDocument.create();
    const a4Width = 595.28;
    const a4Height = 841.89;
    const page = pdfDocOut.addPage([a4Width, a4Height]);

    const merged = await renderMergedPageCanvas(session, 1, annotationsByPage[1] ?? [], 2);
    const pngBytes = await canvasToPngBytes(merged);
    const pngImage = await pdfDocOut.embedPng(pngBytes);
    page.drawImage(pngImage, { x: 0, y: 0, width: a4Width, height: a4Height });
  }

  const outBytes = await pdfDocOut.save();
  const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const cleanName = session.fileName.replace(/\.pdf$/i, '');
  triggerBlobDownload(blob, `MociPDF_Hasil_${cleanName}.pdf`);
}
