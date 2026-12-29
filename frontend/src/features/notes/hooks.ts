import { useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys, type NotesFilters } from '../../shared/api/queryKeys';
import { usePdfExport } from '../../shared/lib/usePdfExport';
import { downloadNotesPdf, fetchNotes, type ExportOptions } from './api';

export function useNotesIndex(filters: NotesFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.notesIndex(filters),
    queryFn: ({ pageParam }) => fetchNotes(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

/** Opens the notes as a PDF in a new tab. */
export function useExportNotes() {
  return usePdfExport({
    fetchPdf: (options: ExportOptions) => downloadNotesPdf(options),
    fileName: (options) => `matn-notes-${options.layout}-${new Date().toISOString().slice(0, 10)}.pdf`,
  });
}
