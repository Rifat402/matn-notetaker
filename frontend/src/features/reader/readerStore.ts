import type { AnnotationColor } from '@matn/contracts';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ReaderTool = 'select' | 'highlight' | 'underline' | 'note' | 'pen' | 'eraser';

export const FONT_SCALE_MIN = 0.8;
export const FONT_SCALE_MAX = 1.8;
const FONT_SCALE_STEP = 0.1;

/**
 * Client-only reader state: the tool in hand, the ink colour, the type size
 * and which note is open. Server data lives in TanStack Query, never here.
 * The pencil case (tool, colour, size) is remembered between visits.
 */
interface ReaderState {
  tool: ReaderTool;
  color: AnnotationColor;
  fontScale: number;
  tocOpen: boolean;
  activeAnnotationId: string | null;
  setTool: (tool: ReaderTool) => void;
  setColor: (color: AnnotationColor) => void;
  enlargeText: () => void;
  shrinkText: () => void;
  toggleToc: () => void;
  closeToc: () => void;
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
      tocOpen: false,
      activeAnnotationId: null,
      setTool: (tool) => set({ tool }),
      setColor: (color) => set({ color }),
      enlargeText: () => set((state) => ({ fontScale: clampScale(state.fontScale + FONT_SCALE_STEP) })),
      shrinkText: () => set((state) => ({ fontScale: clampScale(state.fontScale - FONT_SCALE_STEP) })),
      toggleToc: () => set((state) => ({ tocOpen: !state.tocOpen })),
      closeToc: () => set({ tocOpen: false }),
      setActiveAnnotation: (activeAnnotationId) => set({ activeAnnotationId }),
    }),
    {
      name: 'matn-reader-preferences',
      version: 1,
      partialize: ({ tool, color, fontScale }) => ({ tool, color, fontScale }),
    },
  ),
);
