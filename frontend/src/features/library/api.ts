import type { BookDto, ImportManualBookInput, ShamelaLibrarySearchDto, ShelfEntryDto } from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const fetchShelf = () => apiRequest<ShelfEntryDto[]>('/shelf');

export const importFromShamela = (reference: string) =>
  apiRequest<BookDto>('/imports/shamela', { method: 'POST', body: { reference } });

export const searchShamelaLibrary = (q: string, signal?: AbortSignal) =>
  apiRequest<ShamelaLibrarySearchDto>('/shamela/library', { query: { q }, signal });

export const importManual = (input: ImportManualBookInput) =>
  apiRequest<BookDto>('/imports/manual', { method: 'POST', body: input });

export const removeFromShelf = (bookId: string) =>
  apiRequest<void>(`/shelf/${bookId}`, { method: 'DELETE' });

export const updateReadingPosition = (bookId: string, lastPageIndex: number) =>
  apiRequest<void>(`/shelf/${bookId}`, { method: 'PATCH', body: { lastPageIndex } });
