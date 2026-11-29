import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DocumentSession, PageDimension } from '../types/editor';

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  workerConfigured = true;
}

/**
 * Loads a PDF file locally with pdf.js and inspects every page's true unscaled
 * viewport dimensions so mixed portrait/landscape documents render without distortion.
 */
export async function loadPdfDocumentFromFile(
  file: File,
  nextSessionId: number,
): Promise<DocumentSession> {
  ensurePdfWorkerConfigured();

  const arrayBuffer = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(arrayBuffer.slice(0));

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  const pageDims: Record<number, PageDimension> = {};
  const pageNumbers = Array.from({ length: pdfDoc.numPages }, (_, idx) => idx + 1);

  // Fetch viewport sizes in small parallel batches for fast startup even on large PDFs
  const BATCH_SIZE = 12;
  for (let start = 0; start < pageNumbers.length; start += BATCH_SIZE) {
    const batch = pageNumbers.slice(start, start + BATCH_SIZE);
    await Promise.all(
      batch.map(async (pageNum) => {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1 });
        pageDims[pageNum] = { w: viewport.width, h: viewport.height };
      }),
    );
  }

  return {
    id: nextSessionId,
    mode: 'pdf',
    fileName: file.name,
    displayLabel: file.name,
    pdfDoc,
    pdfBytes,
    totalPages: pdfDoc.numPages,
    pageDims,
  };
}
