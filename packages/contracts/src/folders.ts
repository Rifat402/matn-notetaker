import { z } from 'zod';

export const FOLDER_NAME_MAX_LENGTH = 80;

const folderName = z.string().trim().min(1).max(FOLDER_NAME_MAX_LENGTH);

export const createFolderSchema = z.object({
  name: folderName,
  /** The folder to create it inside; omitted or null for the top level. */
  parentId: z.uuid().nullish(),
});
export type CreateFolderInput = z.infer<typeof createFolderSchema>;

/** Renames a folder, moves it into another (null for the top level), or both. */
export const updateFolderSchema = z
  .object({ name: folderName.optional(), parentId: z.uuid().nullable().optional() })
  .refine((input) => input.name !== undefined || input.parentId !== undefined, {
    message: 'Give a new name, a new parent folder, or both',
  });
export type UpdateFolderInput = z.infer<typeof updateFolderSchema>;

/** Puts another copy of a book on the shelf: in a folder, or loose with null. */
export const addShelfEntrySchema = z.object({
  bookId: z.uuid(),
  folderId: z.uuid().nullable(),
});
export type AddShelfEntryInput = z.infer<typeof addShelfEntrySchema>;

/** Moves one place of a book on the shelf into a folder, or out of every folder with null. */
export const moveToFolderSchema = z.object({
  folderId: z.uuid().nullable(),
});
export type MoveToFolderInput = z.infer<typeof moveToFolderSchema>;

export interface FolderDto {
  id: string;
  name: string;
  parentId: string | null;
}

export interface FolderWithCountDto extends FolderDto {
  /** Books filed directly in this folder, not counting its subfolders. */
  bookCount: number;
}

/**
 * Whether a folder may move under a new parent: never into itself or into one
 * of its own subfolders, which would cut the branch off from the tree.
 */
export function canMoveFolder(
  folders: readonly Pick<FolderDto, 'id' | 'parentId'>[],
  folderId: string,
  newParentId: string | null,
): boolean {
  const parentOf = new Map(folders.map((folder) => [folder.id, folder.parentId]));
  const seen = new Set<string>();
  for (let current = newParentId; current; current = parentOf.get(current) ?? null) {
    if (current === folderId || seen.has(current)) return false;
    seen.add(current);
  }
  return true;
}
