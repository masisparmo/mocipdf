import { useRef } from 'react';
import { Download, FolderOpen, ImageDown, Loader2, Printer } from 'lucide-react';

interface HeaderBarProps {
  displayLabel: string;
  isExporting: boolean;
  onSelectPdfFile: (file: File) => void;
  onPrint: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
}

export function HeaderBar({
  displayLabel,
  isExporting,
  onSelectPdfFile,
  onPrint,
  onExportPng,
  onExportPdf,
}: HeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="no-print bg-white border-b border-slate-200 px-3 sm:px-4 py-2 flex items-center justify-between gap-3 shrink-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-9 h-9 rounded-xl bg-teal-700 flex items-center justify-center shrink-0 shadow-xs overflow-hidden"
          aria-hidden="true"
        >
          <svg viewBox="4.2 4.2 27.6 28" className="w-8 h-8" fill="none">
            <path
              d="M8 14L10 6L16 10.5C17.3 10.2 18.7 10.2 20 10.5L26 6L28 14C29.5 16 30 18.5 30 21C30 26.8 24.8 30.5 18 30.5C11.2 30.5 6 26.8 6 21C6 18.5 6.5 16 8 14Z"
              fill="#FFF7ED"
              stroke="#1E293B"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="13.5" cy="19.5" r="2.1" fill="#1E293B" />
            <circle cx="22.5" cy="19.5" r="2.1" fill="#1E293B" />
            <path
              d="M16 22.8C17.1 24 18.9 24 20 22.8"
              stroke="#1E293B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="10.4" cy="22.2" r="1.8" fill="#FDA4AF" />
            <circle cx="25.6" cy="22.2" r="1.8" fill="#FDA4AF" />
          </svg>
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-none whitespace-nowrap">
              Moci<span className="text-teal-700">PDF</span>
            </h1>
            <span className="hidden sm:inline text-xs font-medium text-slate-400 whitespace-nowrap">
              Gratis · Offline
            </span>
          </div>
          <p
            className="text-xs text-slate-500 truncate max-w-[140px] sm:max-w-[300px] mt-0.5"
            title={displayLabel}
          >
            {displayLabel}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onSelectPdfFile(file);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
        >
          <FolderOpen className="w-4 h-4 shrink-0" />
          <span>Buka PDF</span>
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={isExporting}
          title="Cetak halaman aktif beserta coretan"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Printer className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">Print</span>
        </button>

        <button
          type="button"
          onClick={onExportPng}
          disabled={isExporting}
          title="Simpan halaman aktif sebagai gambar PNG"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <ImageDown className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">PNG</span>
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={isExporting}
          title="Unduh semua halaman hasil coretan sebagai PDF"
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-1"
        >
          {isExporting ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Download className="w-4 h-4 shrink-0" />
          )}
          <span className="hidden sm:inline">Simpan PDF</span>
        </button>
      </div>
    </header>
  );
}
