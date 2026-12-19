import { useEffect, useRef } from 'react';
import { useUpdateReadingPosition } from '../../library/hooks';

const SAVE_DELAY_MS = 800;

/**
 * Moves the bookmark ribbon once the student settles on a page. Flicking
 * through pages saves only the last one; leaving the reader saves at once.
 */
export function useReadingPosition(bookId: string, pageIndex: number) {
  const { mutate } = useUpdateReadingPosition();
  const pending = useRef<{ bookId: string; pageIndex: number } | null>(null);
  const save = useRef(mutate);

  useEffect(() => {
    save.current = mutate;
  }, [mutate]);

  useEffect(() => {
    pending.current = { bookId, pageIndex };
    const timer = setTimeout(() => {
      if (pending.current) save.current(pending.current);
      pending.current = null;
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [bookId, pageIndex]);

  useEffect(
    () => () => {
      if (pending.current) save.current(pending.current);
    },
    [],
  );
}
