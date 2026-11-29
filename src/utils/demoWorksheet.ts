import { BASE_CANVAS_WIDTH } from '../constants/editor';
import { traceRoundedRect } from './canvasRenderer';

const FONT = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
const TEAL = '#0f766e';
const AMBER = '#d97706';
const SLATE_900 = '#1e293b';
const SLATE_700 = '#334155';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_300 = '#cbd5e1';

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  num: string,
  title: string,
  y: number,
  s: number,
): void {
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.arc(72 * s, y, 16 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${16 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(num, 72 * s, y + 6 * s);

  ctx.textAlign = 'left';
  ctx.fillStyle = TEAL;
  ctx.font = `700 ${20 * s}px ${FONT}`;
  ctx.fillText(title, 100 * s, y + 7 * s);
}

function drawApple(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 19 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 18 * s);
  ctx.lineTo(cx + 5 * s, cy - 26 * s);
  ctx.stroke();
}

function drawActivity1TenFrame(ctx: CanvasRenderingContext2D, w: number, s: number): void {
  drawSectionHeading(ctx, '1', 'Hitung apel di dalam Bingkai 10, lalu tulis angkanya!', 224 * s, s);

  ctx.strokeStyle = SLATE_300;
  ctx.lineWidth = 1.5 * s;
  traceRoundedRect(ctx, 56 * s, 252 * s, w - 112 * s, 195 * s, 14 * s);
  ctx.stroke();

  const gx = 84 * s;
  const gy = 278 * s;
  const cellW = 68 * s;
  const cellH = 68 * s;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 2 * s;
      ctx.strokeRect(gx + col * cellW, gy + row * cellH, cellW, cellH);

      const index = row * 5 + col;
      if (index < 7) {
        drawApple(ctx, gx + col * cellW + cellW / 2, gy + row * cellH + cellH / 2 + 3 * s, s);
      }
    }
  }

  ctx.fillStyle = SLATE_900;
  ctx.font = `700 ${18 * s}px ${FONT}`;
  ctx.fillText('Jumlah Apel:', 490 * s, 326 * s);

  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.5 * s;
  traceRoundedRect(ctx, 490 * s, 344 * s, 110 * s, 72 * s, 12 * s);
  ctx.stroke();
}

function drawActivity2LetterMatch(ctx: CanvasRenderingContext2D, w: number, s: number): void {
  drawSectionHeading(ctx, '2', 'Tarik garis dari huruf besar ke huruf kecilnya!', 504 * s, s);

  ctx.strokeStyle = SLATE_300;
  ctx.lineWidth = 1.5 * s;
  traceRoundedRect(ctx, 56 * s, 532 * s, w - 112 * s, 250 * s, 14 * s);
  ctx.stroke();

  const uppers = ['A', 'B', 'D', 'M'];
  const lowers = ['d', 'a', 'm', 'b'];

  ctx.textAlign = 'center';
  for (let i = 0; i < uppers.length; i++) {
    const cx = (155 + i * 160) * s;

    // Uppercase tile + teal anchor dot
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 2.2 * s;
    traceRoundedRect(ctx, cx - 34 * s, 558 * s, 68 * s, 58 * s, 12 * s);
    ctx.stroke();

    ctx.fillStyle = TEAL;
    ctx.font = `800 ${28 * s}px ${FONT}`;
    ctx.fillText(uppers[i], cx, 597 * s);
    ctx.beginPath();
    ctx.arc(cx, 632 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Amber anchor dot + lowercase tile
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(cx, 690 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = SLATE_400;
    ctx.lineWidth = 2 * s;
    traceRoundedRect(ctx, cx - 34 * s, 706 * s, 68 * s, 58 * s, 12 * s);
    ctx.stroke();

    ctx.fillStyle = SLATE_900;
    ctx.font = `800 ${28 * s}px ${FONT}`;
    ctx.fillText(lowers[i], cx, 745 * s);
  }
  ctx.textAlign = 'left';
}

function drawActivity3FreeDraw(ctx: CanvasRenderingContext2D, w: number, s: number): void {
  drawSectionHeading(ctx, '3', 'Pilih alat Pena / Stabilo di atas untuk mulai mencoret!', 836 * s, s);

  ctx.strokeStyle = SLATE_300;
  ctx.setLineDash([8 * s, 6 * s]);
  ctx.lineWidth = 2 * s;
  traceRoundedRect(ctx, 56 * s, 864 * s, w - 112 * s, 178 * s, 14 * s);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function renderDemoWorksheet(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const s = w / BASE_CANVAS_WIDTH;
  ctx.save();

  // Sheet background & outer frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 3 * s;
  traceRoundedRect(ctx, 28 * s, 28 * s, w - 56 * s, h - 56 * s, 18 * s);
  ctx.stroke();

  // Header
  ctx.fillStyle = TEAL;
  ctx.font = `800 ${14 * s}px ${FONT}`;
  ctx.fillText('SERI BELAJAR BERSAMA MOCI  •  LEMBAR LATIHAN CONTOH', 56 * s, 72 * s);

  ctx.fillStyle = SLATE_900;
  ctx.font = `800 ${28 * s}px ${FONT}`;
  ctx.fillText('Ayo Coba Coret-Coret di Sini!', 56 * s, 112 * s);

  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(56 * s, 128 * s);
  ctx.lineTo(w - 56 * s, 128 * s);
  ctx.stroke();

  // Name & Class lines
  ctx.fillStyle = SLATE_700;
  ctx.font = `600 ${16 * s}px ${FONT}`;
  ctx.fillText('Nama:', 56 * s, 168 * s);
  ctx.fillText('Kelas:', 470 * s, 168 * s);

  ctx.strokeStyle = SLATE_400;
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(120 * s, 172 * s);
  ctx.lineTo(440 * s, 172 * s);
  ctx.moveTo(530 * s, 172 * s);
  ctx.lineTo(w - 56 * s, 172 * s);
  ctx.stroke();

  // Worksheet activities
  drawActivity1TenFrame(ctx, w, s);
  drawActivity2LetterMatch(ctx, w, s);
  drawActivity3FreeDraw(ctx, w, s);

  // Footer note
  ctx.fillStyle = SLATE_500;
  ctx.font = `500 ${12 * s}px ${FONT}`;
  ctx.fillText(
    'MociPDF  |  Klik "Buka PDF" untuk membuka file PDF Anda dan gulir menerus antarhalaman',
    56 * s,
    h - 44 * s,
  );

  ctx.restore();
}
