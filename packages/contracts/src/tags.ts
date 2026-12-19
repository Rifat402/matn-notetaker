import { z } from 'zod';

export const TAG_NAME_MAX_LENGTH = 60;
export const TAG_ID_LIST_LIMIT = 20;

export const createTagSchema = z.object({
  name: z.string().trim().min(1).max(TAG_NAME_MAX_LENGTH),
});
export type CreateTagInput = z.infer<typeof createTagSchema>;

export const renameTagSchema = createTagSchema;
export type RenameTagInput = CreateTagInput;

export interface TagDto {
  id: string;
  name: string;
}

export interface TagWithUsageDto extends TagDto {
  annotationCount: number;
}
