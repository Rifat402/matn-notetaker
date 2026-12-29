import type { CreateNotebookInput, NotebookDto, UpdateNotebookInput } from '@matn/contracts';
import { apiDownload, apiRequest } from '../../shared/api/http';

export const fetchNotebook = (id: string) => apiRequest<NotebookDto>(`/notebooks/${id}`);

/** A new notebook, put on the shelf in a folder (or at the top with null). */
export const createNotebook = (input: Pick<CreateNotebookInput, 'title'> & { folderId: string | null; body?: string }) =>
  apiRequest<NotebookDto>('/notebooks', { method: 'POST', body: input });

export const updateNotebook = ({ id, ...changes }: UpdateNotebookInput & { id: string }) =>
  apiRequest<NotebookDto>(`/notebooks/${id}`, { method: 'PATCH', body: changes });

export const deleteNotebook = (id: string) => apiRequest<void>(`/notebooks/${id}`, { method: 'DELETE' });

export const downloadNotebookPdf = (id: string) => apiDownload(`/exports/notebooks/${id}`);
