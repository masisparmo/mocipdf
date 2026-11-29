import { useEffect } from 'react';

interface ClearConfirmModalProps {
  open: boolean;
  pageNum: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ClearConfirmModal({
  open,
  pageNum,
  onCancel,
  onConfirm,
}: ClearConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
      onClick={onCancel}
      className="no-print fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 border border-slate-200"
      >
        <h2 id="clear-modal-title" className="text-base font-bold text-slate-900 mb-1.5">
          Bersihkan Coretan Halaman Ini?
        </h2>
        <p className="text-sm text-slate-600 mb-5 leading-relaxed">
          Semua coretan dan teks pada halaman{' '}
          <strong className="font-mono tabular-nums text-slate-900">{pageNum}</strong> akan dihapus.
          Isi asli PDF tidak berubah dan Anda masih dapat mengurungkannya dengan Ctrl+Z.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Ya, Bersihkan
          </button>
        </div>
      </div>
    </div>
  );
}
