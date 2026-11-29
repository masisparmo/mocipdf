import { useRef } from 'react';
import {
  Eraser,
  Hand,
  Highlighter,
  ImagePlus,
  PenTool,
  Pencil,
  Redo2,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import {
  COLOR_SWATCHES,
  STROKE_SIZE_MAX,
  STROKE_SIZE_MIN,
  TOOL_DEFINITIONS,
} from '../constants/editor';
import type { ToolType } from '../types/editor';

interface ToolbarProps {
  tool: ToolType;
  color: string;
  size: number;
  stylusOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTool: (tool: ToolType) => void;
  onInsertImageFile: (file: File) => void;
  onSelectColor: (hex: string) => void;
  onChangeSize: (size: number) => void;
  onToggleStylusOnly: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRequestClear: () => void;
}

const TOOL_ICONS: Record<ToolType, typeof Hand> = {
  pointer: Hand,
  pen: Pencil,
  highlighter: Highlighter,
  text: Type,
  eraser: Eraser,
};

export function Toolbar({
  tool,
  color,
  size,
  stylusOnly,
  canUndo,
  canRedo,
  onSelectTool,
  onInsertImageFile,
  onSelectColor,
  onChangeSize,
  onToggleStylusOnly,
  onUndo,
  onRedo,
  onRequestClear,
}: ToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const normalizedColor = color.toLowerCase();

  return (
    <div className="no-print bg-slate-50 border-b border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-10">
      {/* Left: Tool selector + Insert Image + Palm Rejection toggle */}
      <div className="flex items-center gap-2 flex-wrap">
        <div
          role="group"
          aria-label="Alat gambar"
          className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5 gap-0.5"
        >
          {TOOL_DEFINITIONS.map((def) => {
            const Icon = TOOL_ICONS[def.id];
            const isActive = tool === def.id;
            return (
              <button
                key={def.id}
                type="button"
                title={def.title}
                aria-pressed={isActive}
                onClick={() => onSelectTool(def.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{def.label}</span>
              </button>
            );
          })}
        </div>

        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onInsertImageFile(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          title="Tambahkan gambar/foto ke halaman PDF aktif (bisa digeser & diubah ukurannya)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <ImagePlus className="w-4 h-4 text-teal-700 shrink-0" />
          <span className="hidden sm:inline">Gambar</span>
        </button>

        <button
          type="button"
          aria-pressed={stylusOnly}
          onClick={onToggleStylusOnly}
          title="Aktifkan agar hanya Stylus/Pen yang menggambar (jari tetap untuk gulir halaman di tablet)"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
            stylusOnly
              ? 'bg-teal-50 border-teal-600 text-teal-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <PenTool className="w-3.5 h-3.5 text-teal-700 shrink-0" />
          <span>{stylusOnly ? 'Khusus Pen Tablet' : 'Semua Sentuhan'}</span>
        </button>
      </div>

      {/* Center: Color Swatches & Brush Size */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="flex items-center gap-1.5" role="group" aria-label="Pilihan warna">
          {COLOR_SWATCHES.map((swatch) => {
            const isActive = normalizedColor === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.label}
                aria-pressed={isActive}
                onClick={() => onSelectColor(swatch.hex)}
                style={{ backgroundColor: swatch.hex }}
                className={`w-6 h-6 rounded-full border-2 border-white shrink-0 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isActive
                    ? 'scale-115 ring-2 ring-teal-700'
                    : 'ring-1 ring-slate-300 hover:scale-110'
                }`}
              />
            );
          })}

          <label
            title="Pilih warna bebas"
            className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-slate-300 bg-white cursor-pointer overflow-hidden shrink-0 hover:scale-110 transition-transform"
          >
            <input
              type="color"
              aria-label="Warna bebas"
              value={color}
              onChange={(e) => onSelectColor(e.target.value)}
              className="w-8 h-8 cursor-pointer border-0 p-0 bg-transparent"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1">
          <span className="text-[11px] font-semibold text-slate-500">Ukuran</span>
          <input
            type="range"
            aria-label="Ukuran goresan"
            min={STROKE_SIZE_MIN}
            max={STROKE_SIZE_MAX}
            value={size}
            onChange={(e) => onChangeSize(Number(e.target.value))}
            className="w-16 sm:w-20 accent-teal-700 cursor-pointer"
          />
          <span className="font-mono tabular-nums text-xs font-bold text-slate-800 w-5 text-right">
            {size}
          </span>
        </div>
      </div>

      {/* Right: Undo, Redo & Clear */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Urungkan (Ctrl+Z)"
          aria-label="Urungkan"
          className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Ulangi (Ctrl+Y)"
          aria-label="Ulangi"
          className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onRequestClear}
          title="Bersihkan semua coretan di halaman aktif"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Bersihkan</span>
        </button>
      </div>
    </div>
  );
}
