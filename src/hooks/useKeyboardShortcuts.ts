import { useEffect } from 'react';
import type { ToolType } from '../types/editor';

interface UseKeyboardShortcutsOptions {
  disabled: boolean;
  onSelectTool: (tool: ToolType) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDeleteSelectedText: () => void;
}

const TOOL_KEY_MAP: Record<string, ToolType> = {
  v: 'pointer',
  p: 'pen',
  h: 'highlighter',
  t: 'text',
  e: 'eraser',
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export function useKeyboardShortcuts({
  disabled,
  onSelectTool,
  onUndo,
  onRedo,
  onDeleteSelectedText,
}: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;

      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        onRedo();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        onDeleteSelectedText();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && TOOL_KEY_MAP[key]) {
        onSelectTool(TOOL_KEY_MAP[key]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, onSelectTool, onUndo, onRedo, onDeleteSelectedText]);
}
