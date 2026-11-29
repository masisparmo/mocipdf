import { useCallback, useState } from 'react';
import type { AnnotationItem } from '../types/editor';

interface PageHistory {
  past: AnnotationItem[][];
  present: AnnotationItem[];
  future: AnnotationItem[][];
}

type HistoryByPage = Record<number, PageHistory>;

const EMPTY_ITEMS: readonly AnnotationItem[] = [];
const MAX_HISTORY_DEPTH = 60;

function getPageHistory(map: HistoryByPage, pageNum: number): PageHistory {
  return map[pageNum] ?? { past: [], present: [], future: [] };
}

function pushSnapshot(history: PageHistory, nextPresent: AnnotationItem[]): PageHistory {
  const nextPast = [...history.past, history.present];
  if (nextPast.length > MAX_HISTORY_DEPTH) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

export function useAnnotations() {
  const [historyByPage, setHistoryByPage] = useState<HistoryByPage>({});

  const getPageItems = useCallback(
    (pageNum: number): readonly AnnotationItem[] => {
      return historyByPage[pageNum]?.present ?? EMPTY_ITEMS;
    },
    [historyByPage],
  );

  const canUndo = useCallback(
    (pageNum: number): boolean => {
      return (historyByPage[pageNum]?.past.length ?? 0) > 0;
    },
    [historyByPage],
  );

  const canRedo = useCallback(
    (pageNum: number): boolean => {
      return (historyByPage[pageNum]?.future.length ?? 0) > 0;
    },
    [historyByPage],
  );

  const addAnnotation = useCallback((pageNum: number, item: AnnotationItem) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      return {
        ...prev,
        [pageNum]: pushSnapshot(current, [...current.present, item]),
      };
    });
  }, []);

  const updateAnnotation = useCallback(
    (
      pageNum: number,
      id: string,
      updater: (item: AnnotationItem) => AnnotationItem,
      recordHistory = true,
    ) => {
      setHistoryByPage((prev) => {
        const current = getPageHistory(prev, pageNum);
        const index = current.present.findIndex((it) => it.id === id);
        if (index === -1) return prev;

        const nextPresent = current.present.slice();
        nextPresent[index] = updater(current.present[index]);

        return {
          ...prev,
          [pageNum]: recordHistory
            ? pushSnapshot(current, nextPresent)
            : { ...current, present: nextPresent },
        };
      });
    },
    [],
  );

  const commitPageSnapshot = useCallback((pageNum: number, snapshotBeforeEdit: AnnotationItem[]) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      const nextPast = [...current.past, snapshotBeforeEdit];
      if (nextPast.length > MAX_HISTORY_DEPTH) {
        nextPast.shift();
      }
      return {
        ...prev,
        [pageNum]: {
          past: nextPast,
          present: current.present,
          future: [],
        },
      };
    });
  }, []);

  const removeAnnotation = useCallback((pageNum: number, id: string) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      const nextPresent = current.present.filter((it) => it.id !== id);
      if (nextPresent.length === current.present.length) return prev;
      return {
        ...prev,
        [pageNum]: pushSnapshot(current, nextPresent),
      };
    });
  }, []);

  const clearPage = useCallback((pageNum: number) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      if (current.present.length === 0) return prev;
      return {
        ...prev,
        [pageNum]: pushSnapshot(current, []),
      };
    });
  }, []);

  const undo = useCallback((pageNum: number) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      if (current.past.length === 0) return prev;
      const previous = current.past[current.past.length - 1];
      return {
        ...prev,
        [pageNum]: {
          past: current.past.slice(0, -1),
          present: previous,
          future: [current.present, ...current.future],
        },
      };
    });
  }, []);

  const redo = useCallback((pageNum: number) => {
    setHistoryByPage((prev) => {
      const current = getPageHistory(prev, pageNum);
      if (current.future.length === 0) return prev;
      const [next, ...restFuture] = current.future;
      return {
        ...prev,
        [pageNum]: {
          past: [...current.past, current.present],
          present: next,
          future: restFuture,
        },
      };
    });
  }, []);

  const resetAll = useCallback(() => {
    setHistoryByPage({});
  }, []);

  const getAllPagesMap = useCallback((): Record<number, readonly AnnotationItem[]> => {
    const result: Record<number, readonly AnnotationItem[]> = {};
    for (const [key, value] of Object.entries(historyByPage)) {
      result[Number(key)] = value.present;
    }
    return result;
  }, [historyByPage]);

  return {
    getPageItems,
    canUndo,
    canRedo,
    addAnnotation,
    updateAnnotation,
    commitPageSnapshot,
    removeAnnotation,
    clearPage,
    undo,
    redo,
    resetAll,
    getAllPagesMap,
  };
}
