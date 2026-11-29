import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';

interface FooterBarProps {
  currentPage: number;
  totalPages: number;
  displayZoom: number;
  onJumpToPage: (pageNum: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
}

export function FooterBar({
  currentPage,
  totalPages,
  displayZoom,
  onJumpToPage,
  onZoomIn,
  onZoomOut,
  onZoomFit,
}: FooterBarProps) {
  const [inputValue, setInputValue] = useState(String(currentPage));

  useEffect(() => {
    setInputValue(String(currentPage));
  }, [currentPage]);

  const commitPageInput = () => {
    const parsed = parseInt(inputValue, 10);
    if (!Number.isNaN(parsed)) {
      onJumpToPage(parsed);
    } else {
      setInputValue(String(currentPage));
    }
  };

  return (
    <footer className="no-print bg-white border-t border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
      {/* Page navigation */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          disabled={currentPage <= 1}
          onClick={() => onJumpToPage(currentPage - 1)}
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <span>Hal.</span>
          <input
            type="number"
            aria-label="Nomor halaman"
            min={1}
            max={totalPages}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitPageInput();
                e.currentTarget.blur();
              }
            }}
            className="w-12 text-center font-mono tabular-nums border border-slate-300 rounded-md py-1 text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-600"
          />
          <span className="font-mono tabular-nums text-slate-500">/ {totalPages}</span>
        </div>

        <button
          type="button"
          aria-label="Halaman berikutnya"
          disabled={currentPage >= totalPages}
          onClick={() => onJumpToPage(currentPage + 1)}
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle shortcut & usage guide */}
      <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
        <span>Gulir menerus dengan Mode Tangan</span>
        <span aria-hidden="true">·</span>
        <span>Cubit 2 jari untuk zoom</span>
        <span aria-hidden="true">·</span>
        <span>Pilih Pena untuk mencoret</span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-teal-700">MociPDF</span>
      </div>

      {/* Zoom controls */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onZoomOut}
          title="Perkecil"
          aria-label="Perkecil"
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <span className="font-mono tabular-nums text-xs font-bold text-slate-700 w-12 text-center">
          {Math.round(displayZoom * 100)}%
        </span>

        <button
          type="button"
          onClick={onZoomIn}
          title="Perbesar"
          aria-label="Perbesar"
          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onZoomFit}
          title="Sesuaikan lebar layar"
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
        >
          Pas
        </button>
      </div>
    </footer>
  );
}
