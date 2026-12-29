import type { AnnotationColor } from '@matn/contracts';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ReaderTool = 'select' | 'highlight' | 'underline' | 'note' | 'pen' | 'eraser';

/** What the column beside the pencil case shows: the book's contents, or a search of it. */
export type ReaderPanel = 'contents' | 'search';

export const FONT_SCALE_MIN = 0.8;
export const FONT_SCALE_MAX = 1.8;
const FONT_SCALE_STEP = 0.1;

/**
 * Client-only reader state: the tool in hand, the ink colour, the type size
 * which side panel and which note are open. Server data lives in TanStack Query, never here.
 * The pencil case (tool, colour, size) is remembered between visits.
 */
interface ReaderState {
  tool: ReaderTool;
  color: AnnotationColor;
  fontScale: number;
  panel: ReaderPanel | null;
  activeAnnotationId: string | null;
  setTool: (tool: ReaderTool) => void;
  setColor: (color: AnnotationColor) => void;
  enlargeText: () => void;
  shrinkText: () => void;
  /** Opens the panel, or closes it when it is already open. */
  togglePanel: (panel: ReaderPanel) => void;
  openPanel: (panel: ReaderPanel) => void;
  closePanel: () => void;
  setActiveAnnotation: (id: string | null) => void;
}

const clampScale = (scale: number) =>
  Math.round(Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, scale)) * 10) / 10;

export const useReaderStore = create<ReaderState>()(
  persist(
    (set) => ({
      tool: 'select',
      color: 'yellow',
      fontScale: 1,
      panel: null,
      activeAnnotationId: null,
      setTool: (tool) => set({ tool }),
      setColor: (color) => set({ color }),
      enlargeText: () => set((state) => ({ fontScale: clampScale(state.fontScale + FONT_SCALE_STEP) })),
      shrinkText: () => set((state) => ({ fontScale: clampScale(state.fontScale - FONT_SCALE_STEP) })),
      togglePanel: (panel) => set((state) => ({ panel: state.panel === panel ? null : panel })),
      openPanel: (panel) => set({ panel }),
      closePanel: () => set({ panel: null }),
      setActiveAnnotation: (activeAnnotationId) => set({ activeAnnotationId }),
    }),
    {
      name: 'matn-reader-preferences',
      version: 1,
      partialize: ({ tool, color, fontScale }) => ({ tool, color, fontScale }),
    },
  ),
);
