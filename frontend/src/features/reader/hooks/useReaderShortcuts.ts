import { useEffect } from 'react';
import { useReaderStore, type ReaderTool } from '../readerStore';

const TOOL_KEYS: Record<string, ReaderTool> = {
  v: 'select',
  h: 'highlight',
  u: 'underline',
  n: 'note',
  p: 'pen',
  e: 'eraser',
};

interface ShortcutHandlers {
  onNextPage: () => void;
  onPreviousPage: () => void;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * Keyboard use of the reader. Arabic books open right to left, so the left
 * arrow turns to the next page.
 */
export function useReaderShortcuts({ onNextPage, onPreviousPage }: ShortcutHandlers) {
  const setTool = useReaderStore((state) => state.setTool);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ArrowLeft') onNextPage();
      else if (event.key === 'ArrowRight') onPreviousPage();
      else if (event.key === 'Escape') setTool('select');
      else if (TOOL_KEYS[event.key]) setTool(TOOL_KEYS[event.key]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNextPage, onPreviousPage, setTool]);
}
