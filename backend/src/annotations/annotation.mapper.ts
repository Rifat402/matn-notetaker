import type { AnnotationDto, TagDto } from '@matn/contracts';

export type AnnotationRecord = Omit<AnnotationDto, 'tags' | 'createdAt' | 'updatedAt'> & {
  createdAt: Date;
  updatedAt: Date;
};

export function toAnnotationDto<T extends AnnotationRecord>(
  record: T,
  tags: TagDto[],
): Omit<T, 'createdAt' | 'updatedAt'> & AnnotationDto {
  return {
    ...record,
    tags,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
