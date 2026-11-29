import type { PDFDocumentProxy } from 'pdfjs-dist';

export type ToolType = 'pointer' | 'pen' | 'highlighter' | 'text' | 'eraser';

export type DocumentMode = 'demo' | 'pdf';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface StrokeAnnotation {
  id: string;
  type: 'pen' | 'highlighter' | 'eraser';
  color: string;
  size: number;
  points: NormalizedPoint[];
}

export interface TextAnnotation {
  id: string;
  type: 'text';
  text: string;
  color: string;
  size: number;
  x: number;
  y: number;
}

export interface ImageAnnotation {
  id: string;
  type: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type AnnotationItem = StrokeAnnotation | TextAnnotation | ImageAnnotation;

export interface PageDimension {
  w: number;
  h: number;
}

export interface DocumentSession {
  id: number;
  mode: DocumentMode;
  fileName: string;
  displayLabel: string;
  pdfDoc: PDFDocumentProxy | null;
  pdfBytes: Uint8Array | null;
  totalPages: number;
  pageDims: Record<number, PageDimension>;
}

export interface SelectedAnnotationRef {
  pageNum: number;
  id: string;
  kind: 'text' | 'image';
}

export interface PendingTextState {
  pageNum: number;
  x: number;
  y: number;
  editId: string | null;
  initialText: string;
}

export interface ZoomAnchor {
  viewX: number;
  viewY: number;
  contentX: number;
  contentY: number;
}

export interface TextBoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
