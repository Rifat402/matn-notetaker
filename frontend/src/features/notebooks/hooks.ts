import type { NotebookDto } from '@matn/contracts';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { queryKeys } from '../../shared/api/queryKeys';
import { usePdfExport } from '../../shared/lib/usePdfExport';
import { createNotebook, deleteNotebook, downloadNotebookPdf, fetchNotebook, updateNotebook } from './api';
import { fileNameFor } from './lib/notebookText';

export function useNotebook(id: string) {
  return useQuery({ queryKey: queryKeys.notebook(id), queryFn: () => fetchNotebook(id) });
}

/** A notebook sits on the shelf like a book, so a change to it can change the shelf and its folders' counts. */
function refreshShelf(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.shelf }),
    queryClient.invalidateQueries({ queryKey: queryKeys.folders }),
  ]);
}

export function useCreateNotebook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createNotebook,
    onSuccess: (notebook) => {
      queryClient.setQueryData(queryKeys.notebook(notebook.id), notebook);
      return refreshShelf(queryClient);
    },
  });
}

export function useRenameNotebook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => updateNotebook({ id, title }),
    onSuccess: (notebook) => {
      // Only the title: the text on the server may be behind what is being typed.
      queryClient.setQueryData<NotebookDto>(queryKeys.notebook(notebook.id), (old) => old && { ...old, title: notebook.title });
      return refreshShelf(queryClient);
    },
  });
}

export function useDeleteNotebook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteNotebook,
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.notebook(id) });
      return refreshShelf(queryClient);
    },
  });
}

/**
 * Opens the notebook as a PDF in a new tab. The PDF is made from the saved
 * text, so `saveFirst` saves what was just typed before it is asked for.
 */
export function useExportNotebook(saveFirst: () => Promise<void>) {
  return usePdfExport({
    fetchPdf: async ({ id }: { id: string; title: string }) => {
      await saveFirst();
      return downloadNotebookPdf(id);
    },
    fileName: ({ title }) => `${fileNameFor(title)}.pdf`,
  });
}

/** A pause in typing this long saves the text. */
export const AUTOSAVE_DELAY_MS = 800;

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'failed';

/**
 * The text being typed into a notebook, saved by itself after each pause in
 * typing, and before the page is left. Saves go one at a time, so an older
 * text can never land after a newer one.
 */
export function useNotebookAutosave(notebook: NotebookDto) {
  const queryClient = useQueryClient();
  const { id } = notebook;
  const [body, setBody] = useState(notebook.body);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [error, setError] = useState<unknown>(null);
  /** The text the server has. */
  const saved = useRef(notebook.body);
  /** The text typed, which the render may not have caught up with. */
  const latest = useRef(notebook.body);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback((): Promise<void> => {
    queue.current = queue.current.then(async () => {
      const value = latest.current;
      if (value === saved.current) return;
      setStatus('saving');
      try {
        const updated = await updateNotebook({ id, body: value });
        saved.current = value;
        queryClient.setQueryData<NotebookDto>(queryKeys.notebook(id), (old) => old && { ...old, body: value, updatedAt: updated.updatedAt });
        setError(null);
        setStatus(latest.current === value ? 'saved' : 'unsaved');
      } catch (failure) {
        setError(failure);
        setStatus('failed');
      }
    });
    return queue.current;
  }, [id, queryClient]);

  const change = (value: string) => {
    latest.current = value;
    setBody(value);
    setStatus('unsaved');
  };

  /** Forgets unsaved typing, for a notebook being deleted. */
  const discard = () => {
    saved.current = latest.current;
  };

  useEffect(() => {
    if (status !== 'unsaved') return;
    const timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [body, status, flush]);

  // Leaving the notebook saves what was typed since the last pause.
  useEffect(() => () => void flush(), [flush]);

  // Closing the tab with typing not yet saved asks first.
  useEffect(() => {
    if (status === 'saved') return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  return { body, change, status, error, flush, discard };
}
