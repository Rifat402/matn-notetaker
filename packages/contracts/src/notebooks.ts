import { z } from 'zod';

export const NOTEBOOK_TITLE_MAX_LENGTH = 200;
export const NOTEBOOK_BODY_MAX_LENGTH = 1_000_000;

const notebookTitle = z.string().trim().min(1).max(NOTEBOOK_TITLE_MAX_LENGTH);
/** The notebook's text, in Markdown (see renderNotebookMarkdown). */
const notebookBody = z.string().max(NOTEBOOK_BODY_MAX_LENGTH);

export const createNotebookSchema = z.object({
  title: notebookTitle,
  body: notebookBody.default(''),
  /** The folder it goes in, or null (or nothing) for the top of the shelf. */
  folderId: z.uuid().nullable().optional(),
});
export type CreateNotebookInput = z.infer<typeof createNotebookSchema>;

export const updateNotebookSchema = z
  .object({ title: notebookTitle.optional(), body: notebookBody.optional() })
  .refine((input) => input.title !== undefined || input.body !== undefined, {
    message: 'Give a new title, a new text, or both',
  });
export type UpdateNotebookInput = z.infer<typeof updateNotebookSchema>;

/**
 * A notebook: one of the student's books (its id is the book's, and it sits on
 * the shelf and in folders as books do), holding Markdown instead of pages.
 */
export interface NotebookDto {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}
