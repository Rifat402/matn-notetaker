import type { BookDto, CreateExcerptInput, FolderDto, FolderWithCountDto, ImportManualBookInput, ShamelaLibrarySearchDto, ShelfEntryDto } from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const fetchShelf = () => apiRequest<ShelfEntryDto[]>('/shelf');

/** Where on the shelf an imported book goes: a folder, or null for the top. */
export interface ImportDestination {
  folderId: string | null;
}

export const importFromShamela = ({ reference, folderId }: { reference: string } & ImportDestination) =>
  apiRequest<BookDto>('/imports/shamela', { method: 'POST', body: { reference, folderId } });

export const searchShamelaLibrary = (q: string, signal?: AbortSignal) =>
  apiRequest<ShamelaLibrarySearchDto>('/shamela/library', { query: { q }, signal });

export const importManual = (input: ImportManualBookInput & ImportDestination) =>
  apiRequest<BookDto>('/imports/manual', { method: 'POST', body: input });

/** A new book of the student's own from a run of another book's pages, both ends included. */
export const createExcerpt = (input: CreateExcerptInput) =>
  apiRequest<BookDto>('/imports/excerpt', { method: 'POST', body: input });

/** Takes one copy of a book off the shelf; copies in other folders stay. */
export const removeShelfEntry = (entryId: string) =>
  apiRequest<void>(`/shelf/entries/${entryId}`, { method: 'DELETE' });

/** Puts another copy of a book in a folder (or loose, with null). */
export const addShelfEntry = ({ bookId, folderId }: { bookId: string; folderId: string | null }) =>
  apiRequest<{ id: string }>('/shelf/entries', { method: 'POST', body: { bookId, folderId } });

export const moveShelfEntry = ({ entryId, folderId }: { entryId: string; folderId: string | null }) =>
  apiRequest<void>(`/shelf/entries/${entryId}/folder`, { method: 'PUT', body: { folderId } });

export const fetchFolders = () => apiRequest<FolderWithCountDto[]>('/folders');

export const createFolder = ({ name, parentId }: { name: string; parentId: string | null }) =>
  apiRequest<FolderDto>('/folders', { method: 'POST', body: { name, parentId } });

/** Renames a folder, moves it under another (null for the top level), or both. */
export const updateFolder = ({ id, ...changes }: { id: string; name?: string; parentId?: string | null }) =>
  apiRequest<FolderDto>(`/folders/${id}`, { method: 'PATCH', body: changes });

export const deleteFolder = (id: string) => apiRequest<void>(`/folders/${id}`, { method: 'DELETE' });

export const updateReadingPosition = (bookId: string, lastPageIndex: number) =>
  apiRequest<void>(`/shelf/${bookId}`, { method: 'PATCH', body: { lastPageIndex } });
