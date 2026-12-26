import type { SourceCollection, SourceItemDto } from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const lookupSource = (collection: SourceCollection, ref: string, signal?: AbortSignal) =>
  apiRequest<SourceItemDto[]>(`/sources/${collection}/lookup`, { query: { ref }, signal });

export const searchSource = (collection: SourceCollection, q: string, signal?: AbortSignal) =>
  apiRequest<SourceItemDto[]>(`/sources/${collection}/search`, { query: { q }, signal });
