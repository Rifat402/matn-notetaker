import { z } from 'zod';

/** Search over the books downloaded in a local Shamela library. */
export const shamelaLibraryQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
});
export type ShamelaLibraryQuery = z.infer<typeof shamelaLibraryQuerySchema>;

export interface ShamelaLibraryBookDto {
  shamelaBookId: number;
  title: string;
  author: string | null;
}

/** `available` is false when the server reads Shamela from the web rather than a local library. */
export interface ShamelaLibrarySearchDto {
  available: boolean;
  items: ShamelaLibraryBookDto[];
}
