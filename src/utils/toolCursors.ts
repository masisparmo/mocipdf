function sanitizeHexColor(hex: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex) ? hex : '#0f766e';
}

function toCursorUrl(svg: string, hotspotX: number, hotspotY: number, fallback: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspotX} ${hotspotY}, ${fallback}`;
}

/**
 * Generates a crisp 28x28 angled pen cursor whose tip hotspot sits exactly at (2, 26)
 * and reflects the active ink color.
 */
export function buildPenCursor(inkColor: string): string {
  const color = sanitizeHexColor(inkColor);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">',
    '<path d="M21 3L25 7L10 22L2 26L6 18Z" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>',
    '<path d="M6 18L10 22L2 26Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>',
    `<path d="M2 26L5.6 24.2L3.8 22.4Z" fill="${color}"/>`,
    '<path d="M18.5 5.5L22.5 9.5L10 22L6 18Z" fill="#1e293b" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round"/>',
    `<path d="M16.2 7.8L20.2 11.8L18 14L14 10Z" fill="${color}"/>`,
    `<path d="M21 3L25 7L22.5 9.5L18.5 5.5Z" fill="${color}" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round"/>`,
    '</svg>',
  ].join('');

  return toCursorUrl(svg, 2, 26, 'crosshair');
}

/**
 * Generates a crisp 28x28 angled chisel-tip stabilo/highlighter cursor whose painting tip
 * sits at (3, 25) and reflects the active highlighter color.
 */
export function buildHighlighterCursor(inkColor: string): string {
  const color = sanitizeHexColor(inkColor);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">',
    '<path d="M19 2L26 9L12.5 22.5L9.5 21.5L6.5 24.5L2 25.5L3.5 21L6.5 18L5.5 15Z" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>',
    `<path d="M4.2 20.4L7.4 23.6L5.6 25.4L2 25.5L2.4 22.2Z" fill="${color}" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>`,
    '<path d="M5.5 15L12.5 22L9.5 21.8L7.4 23.6L4.2 20.4L6.2 18.4Z" fill="#334155" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>',
    `<path d="M19 2L26 9L12.5 22.5L5.5 15.5Z" fill="${color}" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round"/>`,
    '<path d="M15.8 5.2L22.8 12.2L20.3 14.7L13.3 7.7Z" fill="#1e293b"/>',
    '</svg>',
  ].join('');

  return toCursorUrl(svg, 3, 25, 'crosshair');
}
