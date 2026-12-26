import type { AnnotationIndexItemDto, CursorPage, ExportLayout } from '@matn/contracts';
import { apiDownload, apiRequest } from '../../shared/api/http';
import type { NotesFilters } from '../../shared/api/queryKeys';

export const NOTES_PAGE_SIZE = 30;

export const fetchNotes = (filters: NotesFilters, cursor: string | null) =>
  apiRequest<CursorPage<AnnotationIndexItemDto>>('/annotations', {
    query: { ...filters, cursor, limit: NOTES_PAGE_SIZE },
  });

export interface ExportOptions {
  bookId?: string;
  /** Only this page of the book, printed even when it carries no marks. */
  pageIndex?: number;
  tagId?: string;
  layout: ExportLayout;
}

export const downloadNotesPdf = (options: ExportOptions) =>
  apiDownload('/exports/notes.pdf', { ...options });
