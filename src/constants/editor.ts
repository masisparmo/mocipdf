import type { PageDimension, ToolType } from '../types/editor';

export const BASE_CANVAS_WIDTH = 794;
export const BASE_CANVAS_HEIGHT = 1123;

export const DEMO_PAGE_DIM: PageDimension = {
  w: BASE_CANVAS_WIDTH,
  h: BASE_CANVAS_HEIGHT,
};

export const DEMO_FILE_NAME = 'Lembar_Latihan_Moci.pdf';
export const DEMO_DISPLAY_LABEL = 'Lembar Latihan Contoh Moci (Siap Coret)';

export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 3.0;
export const ZOOM_STEP = 0.15;
export const ZOOM_FIT_MAX = 1.25;

export const STROKE_SIZE_MIN = 2;
export const STROKE_SIZE_MAX = 28;
export const DEFAULT_STROKE_SIZE = 4;
export const DEFAULT_COLOR = '#1e293b';

export const MIN_POINT_DIST_SQ = 0.0000015;
export const DRAG_THRESHOLD_PX = 4;

export interface ColorSwatch {
  hex: string;
  label: string;
}

export const COLOR_SWATCHES: readonly ColorSwatch[] = [
  { hex: '#1e293b', label: 'Hitam' },
  { hex: '#dc2626', label: 'Merah' },
  { hex: '#2563eb', label: 'Biru' },
  { hex: '#16a34a', label: 'Hijau' },
  { hex: '#ea580c', label: 'Oranye' },
  { hex: '#9333ea', label: 'Ungu' },
  { hex: '#facc15', label: 'Kuning' },
];

export interface ToolDefinition {
  id: ToolType;
  label: string;
  shortcut: string;
  title: string;
}

export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    id: 'pointer',
    label: 'Pointer',
    shortcut: 'V',
    title: 'Mode Tangan / Pointer — Gulir halaman menerus tanpa mencoret (V)',
  },
  {
    id: 'pen',
    label: 'Pena',
    shortcut: 'P',
    title: 'Pena / Pensil (P)',
  },
  {
    id: 'highlighter',
    label: 'Stabilo',
    shortcut: 'H',
    title: 'Stabilo / Penanda (H)',
  },
  {
    id: 'text',
    label: 'Teks',
    shortcut: 'T',
    title: 'Tambah Teks (T)',
  },
  {
    id: 'eraser',
    label: 'Hapus',
    shortcut: 'E',
    title: 'Penghapus Coretan (E)',
  },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
