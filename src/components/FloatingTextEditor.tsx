import { useEffect, useRef, useState } from 'react';
import type { PendingTextState } from '../types/editor';

interface FloatingTextEditorProps {
  pending: PendingTextState;
  sheetWidth: number;
  sheetHeight: number;
  onConfirm: (text: string) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function FloatingTextEditor({
  pending,
  sheetWidth,
  sheetHeight,
  onConfirm,
  onDelete,
  onCancel,
}: FloatingTextEditorProps) {
  const [value, setValue] = useState(pending.initialText);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setValue(pending.initialText);
  }, [pending]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
    } catch {
      input.focus();
    }
    input.select();
  }, [pending.x, pending.y, pending.editId]);

  const boxWidth = Math.min(288, Math.max(200, sheetWidth - 16));
  const leftPx = Math.round(
    Math.min(Math.max(8, sheetWidth - boxWidth - 8), Math.max(8, pending.x * sheetWidth)),
  );
  let topPx = pending.y * sheetHeight + 10;
  if (topPx + 48 > sheetHeight) {
    topPx = Math.max(8, pending.y * sheetHeight - 50);
  }

  return (
    <div
      style={{ left: leftPx, top: Math.round(topPx) }}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-30 bg-white border-2 border-teal-600 rounded-lg shadow-lg p-1.5 flex items-center gap-1"
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onConfirm(value);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        placeholder="Ketik jawaban..."
        className="text-sm font-semibold text-slate-900 px-2 py-1 outline-none w-36 sm:w-48 bg-transparent"
      />
      <button
        type="button"
        onClick={() => onConfirm(value)}
        className="px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors cursor-pointer"
      >
        OK
      </button>
      {pending.editId !== null && (
        <button
          type="button"
          onClick={onDelete}
          className="px-2 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
        >
          Hapus
        </button>
      )}
      <button
        type="button"
        onClick={onCancel}
        className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
      >
        Batal
      </button>
    </div>
  );
}
