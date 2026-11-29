import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent } from 'react';
import { AboutSeoModal } from './components/AboutSeoModal';
import { ClearConfirmModal } from './components/ClearConfirmModal';
import { FooterBar } from './components/FooterBar';
import { HeaderBar } from './components/HeaderBar';
import { PdfPageSheet, computeCenteredTextY } from './components/PdfPageSheet';
import { Toolbar } from './components/Toolbar';
import {
  DEFAULT_COLOR,
  DEFAULT_STROKE_SIZE,
  DEMO_DISPLAY_LABEL,
  DEMO_FILE_NAME,
  DEMO_PAGE_DIM,
  ZOOM_FIT_MAX,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  clamp,
} from './constants/editor';
import { useAnnotations } from './hooks/useAnnotations';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePinchZoom } from './hooks/usePinchZoom';
import { useSeoMetadata } from './hooks/useSeoMetadata';
import { useToast } from './hooks/useToast';
import type {
  AnnotationItem,
  DocumentSession,
  PendingTextState,
  SelectedTextRef,
  TextAnnotation,
  ToolType,
  ZoomAnchor,
} from './types/editor';
import { exportAnnotatedPdf, exportPageAsPng, renderMergedPageCanvas } from './utils/pdfExporter';
import { loadPdfDocumentFromFile } from './utils/pdfLoader';
import { buildHighlighterCursor, buildPenCursor } from './utils/toolCursors';

interface PendingScrollRestore {
  fracX: number;
  fracY: number;
  viewX: number;
  viewY: number;
}

function createInitialDemoSession(): DocumentSession {
  return {
    id: 1,
    mode: 'demo',
    fileName: DEMO_FILE_NAME,
    displayLabel: DEMO_DISPLAY_LABEL,
    pdfDoc: null,
    pdfBytes: null,
    totalPages: 1,
    pageDims: { 1: DEMO_PAGE_DIM },
  };
}

function createTextId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `txt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [session, setSession] = useState<DocumentSession>(createInitialDemoSession);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [previewZoom, setPreviewZoom] = useState<number | null>(null);
  const [tool, setTool] = useState<ToolType>('pointer');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [size, setSize] = useState(DEFAULT_STROKE_SIZE);
  const [stylusOnly, setStylusOnly] = useState(false);

  const [selectedText, setSelectedText] = useState<SelectedTextRef | null>(null);
  const [pendingText, setPendingText] = useState<PendingTextState | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [printImageUrl, setPrintImageUrl] = useState<string | null>(null);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(() => new Set([1, 2]));
  const [pinchCancelToken, setPinchCancelToken] = useState(0);

  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const pagesStackRef = useRef<HTMLDivElement | null>(null);
  const sheetElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const isPinchingRef = useRef(false);
  const pendingScrollRestoreRef = useRef<PendingScrollRestore | null>(null);

  useSeoMetadata();
  const toast = useToast();
  const annotations = useAnnotations();

  const pageNumbers = useMemo(
    () => Array.from({ length: session.totalPages }, (_, i) => i + 1),
    [session.totalPages],
  );

  // Clean up previous pdf.js document instance on session swap or unmount
  useEffect(() => {
    const doc = session.pdfDoc;
    return () => {
      void doc?.loadingTask.destroy();
    };
  }, [session.pdfDoc]);

  // Sync Pen & Stabilo custom SVG cursors with the active ink color
  useEffect(() => {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--cursor-pen', buildPenCursor(color));
    rootStyle.setProperty('--cursor-highlighter', buildHighlighterCursor(color));
  }, [color]);

  const registerSheetElement = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      sheetElementsRef.current.set(pageNum, el);
    } else {
      sheetElementsRef.current.delete(pageNum);
    }
  }, []);

  // Observe visible sheets for lazy high-DPI rendering
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') {
      setVisiblePages(new Set(pageNumbers));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePages((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const pageNum = Number((entry.target as HTMLElement).dataset.page);
            if (!pageNum) continue;
            for (const neighbor of [pageNum - 1, pageNum, pageNum + 1]) {
              if (neighbor >= 1 && neighbor <= session.totalPages && !next.has(neighbor)) {
                next.add(neighbor);
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      },
      { root, rootMargin: '400px 0px 400px 0px', threshold: 0.01 },
    );

    for (const el of sheetElementsRef.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [session.id, session.totalPages, pageNumbers]);

  // Track which page is currently centered in the scroll viewport
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let rafId: number | null = null;

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const viewMid = container.scrollTop + container.clientHeight * 0.4;
        let closestPage = 1;
        let closestDist = Infinity;

        for (const [pageNum, el] of sheetElementsRef.current.entries()) {
          const mid = el.offsetTop + el.offsetHeight / 2;
          const dist = Math.abs(mid - viewMid);
          if (dist < closestDist) {
            closestDist = dist;
            closestPage = pageNum;
          }
        }

        setCurrentPage((prev) => (prev === closestPage ? prev : closestPage));
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [session.id]);

  // Restore exact reading/pinch scroll focal point right after zoom layout updates
  useLayoutEffect(() => {
    const restore = pendingScrollRestoreRef.current;
    const container = scrollContainerRef.current;
    const stack = pagesStackRef.current;
    if (!restore || !container || !stack) return;

    pendingScrollRestoreRef.current = null;
    const targetLeft = Math.max(0, Math.round(restore.fracX * stack.scrollWidth - restore.viewX));
    const targetTop = Math.max(0, Math.round(restore.fracY * stack.scrollHeight - restore.viewY));
    container.scrollLeft = targetLeft;
    container.scrollTop = targetTop;
  }, [zoom]);

  const applyZoom = useCallback((nextZoom: number, anchor?: ZoomAnchor) => {
    const container = scrollContainerRef.current;
    const stack = pagesStackRef.current;

    if (container && stack) {
      const oldW = Math.max(1, stack.scrollWidth);
      const oldH = Math.max(1, stack.scrollHeight);
      const viewX = anchor ? anchor.viewX : container.clientWidth / 2;
      const viewY = anchor ? anchor.viewY : container.clientHeight / 2;
      const contentX = anchor ? anchor.contentX : container.scrollLeft + viewX;
      const contentY = anchor ? anchor.contentY : container.scrollTop + viewY;

      pendingScrollRestoreRef.current = {
        fracX: contentX / oldW,
        fracY: contentY / oldH,
        viewX,
        viewY,
      };
    }

    const clamped = clamp(Math.round(nextZoom * 100) / 100, ZOOM_MIN, ZOOM_MAX);
    setZoom(clamped);
  }, []);

  const fitToWidth = useCallback(
    (targetSession?: DocumentSession, targetPage?: number) => {
      const container = scrollContainerRef.current;
      const activeSession = targetSession ?? session;
      const pageNum = targetPage ?? currentPage;
      const availW = Math.max(280, (container?.clientWidth ?? 900) - 36);
      const dim = activeSession.pageDims[pageNum] ?? DEMO_PAGE_DIM;
      const fitZoom = clamp(availW / dim.w, ZOOM_MIN, ZOOM_FIT_MAX);
      applyZoom(fitZoom);
    },
    [session, currentPage, applyZoom],
  );

  // Initial fit-to-width on mount
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const availW = Math.max(280, container.clientWidth - 36);
    const fitZoom = clamp(Math.round((availW / DEMO_PAGE_DIM.w) * 100) / 100, ZOOM_MIN, ZOOM_FIT_MAX);
    setZoom(fitZoom);
  }, []);

  // 2-finger pinch-to-zoom gesture
  usePinchZoom({
    scrollContainerRef,
    stackRef: pagesStackRef,
    zoom,
    isPinchingRef,
    onPreviewZoomChange: setPreviewZoom,
    onCommitZoom: applyZoom,
    onPinchStart: () => setPinchCancelToken((n) => n + 1),
  });

  // Load local PDF document
  const handleSelectPdfFile = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        toast.showToast('Pilih berkas berformat PDF (.pdf).');
        return;
      }

      try {
        toast.showToast('Membuka PDF...');
        const nextSession = await loadPdfDocumentFromFile(file, session.id + 1);

        annotations.resetAll();
        setPendingText(null);
        setSelectedText(null);
        setCurrentPage(1);
        setVisiblePages(new Set([1, 2]));
        setTool('pointer');
        setSession(nextSession);

        fitToWidth(nextSession, 1);
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
        toast.showToast(
          `Berhasil membuka ${file.name} (${nextSession.totalPages} halaman — gulir ke bawah untuk halaman berikutnya)`,
        );
      } catch (err) {
        console.error(err);
        toast.showToast('Gagal membuka PDF. Pastikan file tidak terkunci password.');
      }
    },
    [session.id, annotations, fitToWidth, toast],
  );

  // Toolbar interactions
  const handleSelectColor = useCallback(
    (hex: string) => {
      setColor(hex);
      if (selectedText) {
        annotations.updateAnnotation(selectedText.pageNum, selectedText.id, (item) =>
          item.type === 'text' ? { ...item, color: hex } : item,
        );
        return;
      }
      if (tool === 'eraser' || tool === 'pointer') {
        setTool('pen');
      }
    },
    [selectedText, annotations, tool],
  );

  const handleChangeSize = useCallback(
    (nextSize: number) => {
      setSize(nextSize);
      if (selectedText) {
        annotations.updateAnnotation(
          selectedText.pageNum,
          selectedText.id,
          (item) => (item.type === 'text' ? { ...item, size: nextSize } : item),
          false,
        );
      }
    },
    [selectedText, annotations],
  );

  const handleToggleStylusOnly = useCallback(() => {
    setStylusOnly((prev) => {
      const next = !prev;
      toast.showToast(
        next
          ? 'Mode Pen Tablet aktif: hanya stylus/mouse yang mencoret, jari untuk gulir halaman.'
          : 'Mode Semua Sentuhan aktif: jari, stylus, dan mouse bisa mencoret saat alat aktif.',
      );
      return next;
    });
  }, [toast]);

  // Text selection, movement & editing
  const handleSelectText = useCallback((pageNum: number, textItem: TextAnnotation | null) => {
    if (!textItem) {
      setSelectedText(null);
      return;
    }
    setSelectedText({ pageNum, id: textItem.id });
    setSize(textItem.size);
    setColor(textItem.color);
  }, []);

  const handleMoveTextPreview = useCallback(
    (pageNum: number, id: string, x: number, y: number) => {
      annotations.updateAnnotation(
        pageNum,
        id,
        (item) => (item.type === 'text' ? { ...item, x, y } : item),
        false,
      );
    },
    [annotations],
  );

  const handleCommitTextMove = useCallback(
    (pageNum: number, snapshotBeforeDrag: AnnotationItem[]) => {
      annotations.commitPageSnapshot(pageNum, snapshotBeforeDrag);
      toast.showToast('Posisi teks dipindahkan.');
    },
    [annotations, toast],
  );

  const handleConfirmTextEditor = useCallback(
    (rawText: string, canvasWidth: number, canvasHeight: number) => {
      if (!pendingText) return;
      const trimmed = rawText.trim();
      const { pageNum, editId, x, y } = pendingText;

      if (editId !== null) {
        if (trimmed) {
          annotations.updateAnnotation(pageNum, editId, (item) =>
            item.type === 'text' ? { ...item, text: trimmed, color, size } : item,
          );
          toast.showToast('Teks diperbarui.');
        } else {
          annotations.removeAnnotation(pageNum, editId);
          setSelectedText(null);
          toast.showToast('Teks dihapus.');
        }
      } else if (trimmed) {
        const newId = createTextId();
        const centeredY = computeCenteredTextY(y, size, canvasWidth, canvasHeight);
        annotations.addAnnotation(pageNum, {
          id: newId,
          type: 'text',
          text: trimmed,
          color,
          size,
          x,
          y: centeredY,
        });
        setSelectedText({ pageNum, id: newId });
      }

      setPendingText(null);
    },
    [pendingText, color, size, annotations, toast],
  );

  const handleDeleteTextEditor = useCallback(() => {
    if (pendingText?.editId) {
      annotations.removeAnnotation(pendingText.pageNum, pendingText.editId);
      setSelectedText(null);
      toast.showToast('Teks dihapus.');
    }
    setPendingText(null);
  }, [pendingText, annotations, toast]);

  const handleDeleteSelectedText = useCallback(() => {
    if (!selectedText) return;
    annotations.removeAnnotation(selectedText.pageNum, selectedText.id);
    setSelectedText(null);
    toast.showToast('Teks dihapus.');
  }, [selectedText, annotations, toast]);

  // Page navigation
  const handleJumpToPage = useCallback(
    (requestedPage: number) => {
      const target = clamp(requestedPage, 1, session.totalPages);
      setCurrentPage(target);
      const el = sheetElementsRef.current.get(target);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [session.totalPages],
  );

  // Clear page modal
  const handleRequestClear = useCallback(() => {
    if (annotations.getPageItems(currentPage).length === 0) {
      toast.showToast(`Halaman ${currentPage} belum memiliki coretan.`);
      return;
    }
    setClearModalOpen(true);
  }, [annotations, currentPage, toast]);

  const handleConfirmClear = useCallback(() => {
    annotations.clearPage(currentPage);
    if (selectedText?.pageNum === currentPage) {
      setSelectedText(null);
    }
    setClearModalOpen(false);
    toast.showToast(`Coretan halaman ${currentPage} dibersihkan.`);
  }, [annotations, currentPage, selectedText, toast]);

  // Print, PNG & PDF export
  const handlePrint = useCallback(async () => {
    try {
      setIsExporting(true);
      setPrintImageUrl(null);
      const mergedCanvas = await renderMergedPageCanvas(
        session,
        currentPage,
        annotations.getPageItems(currentPage),
        2,
      );
      setPrintImageUrl(mergedCanvas.toDataURL('image/png'));
    } catch (err) {
      console.error(err);
      toast.showToast('Gagal menyiapkan halaman cetak.');
    } finally {
      setIsExporting(false);
    }
  }, [session, currentPage, annotations, toast]);

  const handleExportPng = useCallback(async () => {
    try {
      setIsExporting(true);
      await exportPageAsPng(session, currentPage, annotations.getPageItems(currentPage));
      toast.showToast(`Halaman ${currentPage} disimpan sebagai PNG.`);
    } catch (err) {
      console.error(err);
      toast.showToast('Gagal mengekspor gambar PNG.');
    } finally {
      setIsExporting(false);
    }
  }, [session, currentPage, annotations, toast]);

  const handleExportPdf = useCallback(async () => {
    try {
      setIsExporting(true);
      toast.showToast('Menyimpan PDF hasil coretan...');
      await exportAnnotatedPdf(session, annotations.getAllPagesMap());
      toast.showToast('PDF hasil coretan berhasil diunduh!');
    } catch (err) {
      console.error(err);
      toast.showToast('Gagal mengekspor PDF. Coba simpan sebagai PNG.');
    } finally {
      setIsExporting(false);
    }
  }, [session, annotations, toast]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    disabled: clearModalOpen || aboutModalOpen,
    onSelectTool: setTool,
    onUndo: () => annotations.undo(currentPage),
    onRedo: () => annotations.redo(currentPage),
    onDeleteSelectedText: handleDeleteSelectedText,
  });

  // Drag-and-drop PDF upload
  const handleDragOver = (e: ReactDragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: ReactDragEvent<HTMLElement>) => {
    if (e.currentTarget === e.target) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: ReactDragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleSelectPdfFile(file);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      <HeaderBar
        displayLabel={session.displayLabel}
        isExporting={isExporting}
        onSelectPdfFile={handleSelectPdfFile}
        onPrint={handlePrint}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
      />

      <Toolbar
        tool={tool}
        color={color}
        size={size}
        stylusOnly={stylusOnly}
        canUndo={annotations.canUndo(currentPage)}
        canRedo={annotations.canRedo(currentPage)}
        onSelectTool={setTool}
        onSelectColor={handleSelectColor}
        onChangeSize={handleChangeSize}
        onToggleStylusOnly={handleToggleStylusOnly}
        onUndo={() => annotations.undo(currentPage)}
        onRedo={() => annotations.redo(currentPage)}
        onRequestClear={handleRequestClear}
      />

      <main
        ref={scrollContainerRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`no-print stage-scroll flex-1 relative ${isDragOver ? 'drop-active' : ''}`}
      >
        <div
          ref={pagesStackRef}
          className="min-w-full w-max flex flex-col items-center gap-[18px] p-4 origin-top"
        >
          {pageNumbers.map((pageNum) => (
            <PdfPageSheet
              key={`${session.id}-${pageNum}`}
              session={session}
              pageNum={pageNum}
              dimension={session.pageDims[pageNum] ?? DEMO_PAGE_DIM}
              zoom={zoom}
              isVisible={visiblePages.has(pageNum)}
              tool={tool}
              color={color}
              size={size}
              stylusOnly={stylusOnly}
              annotations={annotations.getPageItems(pageNum)}
              selectedTextId={selectedText?.pageNum === pageNum ? selectedText.id : null}
              pendingText={pendingText?.pageNum === pageNum ? pendingText : null}
              isPinchingRef={isPinchingRef}
              pinchCancelToken={pinchCancelToken}
              scrollContainerRef={scrollContainerRef}
              registerSheetElement={registerSheetElement}
              onActivatePage={setCurrentPage}
              onAddAnnotation={annotations.addAnnotation}
              onMoveTextPreview={handleMoveTextPreview}
              onCommitTextMove={handleCommitTextMove}
              onSelectText={handleSelectText}
              onOpenTextEditor={setPendingText}
              onConfirmTextEditor={handleConfirmTextEditor}
              onDeleteTextEditor={handleDeleteTextEditor}
              onCancelTextEditor={() => setPendingText(null)}
            />
          ))}
        </div>
      </main>

      <FooterBar
        currentPage={currentPage}
        totalPages={session.totalPages}
        displayZoom={previewZoom ?? zoom}
        onJumpToPage={handleJumpToPage}
        onZoomIn={() => applyZoom(zoom + ZOOM_STEP)}
        onZoomOut={() => applyZoom(zoom - ZOOM_STEP)}
        onZoomFit={() => fitToWidth()}
        onOpenAbout={() => setAboutModalOpen(true)}
      />

      <ClearConfirmModal
        open={clearModalOpen}
        pageNum={currentPage}
        onCancel={() => setClearModalOpen(false)}
        onConfirm={handleConfirmClear}
      />

      <AboutSeoModal open={aboutModalOpen} onClose={() => setAboutModalOpen(false)} />

      {/* Toast notification */}
      <div
        role="status"
        aria-live="polite"
        className={`no-print fixed bottom-16 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-lg pointer-events-none transition-opacity duration-200 z-50 ${
          toast.visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {toast.message}
      </div>

      {/* Print-only merged sheet */}
      <div id="print-only-area">
        {printImageUrl && (
          <img
            src={printImageUrl}
            alt="Halaman Cetak MociPDF"
            onLoad={() => {
              window.print();
              setPrintImageUrl(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
