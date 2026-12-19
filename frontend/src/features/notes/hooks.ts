import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { queryKeys, type NotesFilters } from '../../shared/api/queryKeys';
import { downloadBlob } from '../../shared/lib/downloadBlob';
import { downloadNotesPdf, fetchNotes, type ExportOptions } from './api';

export function useNotesIndex(filters: NotesFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.notesIndex(filters),
    queryFn: ({ pageParam }) => fetchNotes(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useExportNotes() {
  return useMutation({
    mutationFn: downloadNotesPdf,
    onSuccess: (pdf: Blob, options: ExportOptions) => {
      const date = new Date().toISOString().slice(0, 10);
      downloadBlob(pdf, `matn-notes-${options.layout}-${date}.pdf`);
    },
  });
}
