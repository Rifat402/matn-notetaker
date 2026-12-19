import type { TagDto, TagWithUsageDto } from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const fetchTags = () => apiRequest<TagWithUsageDto[]>('/tags');

export const createTag = (name: string) => apiRequest<TagDto>('/tags', { method: 'POST', body: { name } });

export const renameTag = ({ id, name }: { id: string; name: string }) =>
  apiRequest<TagDto>(`/tags/${id}`, { method: 'PATCH', body: { name } });

export const deleteTag = (id: string) => apiRequest<void>(`/tags/${id}`, { method: 'DELETE' });
