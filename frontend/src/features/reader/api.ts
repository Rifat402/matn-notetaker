import type {
  AnnotationDto,
  BookDto,
  BookPageDto,
  CreateAnnotationInput,
  TocEntryDto,
  UpdateAnnotationInput,
} from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const fetchBook = (bookId: string) => apiRequest<BookDto>(`/books/${bookId}`);

export const fetchToc = (bookId: string) => apiRequest<TocEntryDto[]>(`/books/${bookId}/toc`);

export const fetchPage = (bookId: string, pageIndex: number) =>
  apiRequest<BookPageDto>(`/books/${bookId}/pages/${pageIndex}`);

export const fetchPageAnnotations = (bookId: string, pageIndex: number) =>
  apiRequest<AnnotationDto[]>(`/books/${bookId}/pages/${pageIndex}/annotations`);

export const createAnnotation = (bookId: string, pageIndex: number, input: CreateAnnotationInput) =>
  apiRequest<AnnotationDto>(`/books/${bookId}/pages/${pageIndex}/annotations`, { method: 'POST', body: input });

export const updateAnnotation = (annotationId: string, input: UpdateAnnotationInput) =>
  apiRequest<AnnotationDto>(`/annotations/${annotationId}`, { method: 'PATCH', body: input });

export const deleteAnnotation = (annotationId: string) =>
  apiRequest<void>(`/annotations/${annotationId}`, { method: 'DELETE' });
