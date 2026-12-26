import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { canMoveFolder, type FolderDto, type FolderWithCountDto } from '@matn/contracts';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { isForeignKeyViolation, isUniqueViolation } from '../database/postgres-errors.js';
import { folders, shelfEntries } from '../database/schema.js';

const folderColumns = { id: folders.id, name: folders.name, parentId: folders.parentId };

export interface FolderChanges {
  name?: string;
  parentId?: string | null;
}

@Injectable()
export class FoldersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list(userId: string): Promise<FolderWithCountDto[]> {
    return this.db
      .select({ ...folderColumns, bookCount: sql<number>`count(${shelfEntries.bookId})::int` })
      .from(folders)
      .leftJoin(shelfEntries, eq(shelfEntries.folderId, folders.id))
      .where(eq(folders.userId, userId))
      .groupBy(folders.id)
      .orderBy(asc(sql`lower(${folders.name})`));
  }

  /** The caller has checked that the parent is the user's; a parent deleted meanwhile is reported as unknown. */
  async create(userId: string, name: string, parentId: string | null): Promise<FolderDto> {
    try {
      const [folder] = await this.db.insert(folders).values({ userId, name, parentId }).returning(folderColumns);
      return folder;
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  /**
   * Renames and/or moves a folder; null when the user has no such folder.
   * The user's folders are locked while the move is checked, so two moves at
   * once cannot join into a loop.
   */
  async update(userId: string, folderId: string, changes: FolderChanges): Promise<FolderDto | null> {
    try {
      return await this.db.transaction(async (tx) => {
        const owned = await tx
          .select({ id: folders.id, parentId: folders.parentId })
          .from(folders)
          .where(eq(folders.userId, userId))
          .for('update');
        if (!owned.some((folder) => folder.id === folderId)) return null;
        const { parentId } = changes;
        if (parentId !== undefined && parentId !== null) {
          if (!owned.some((folder) => folder.id === parentId)) throw unknownFolder();
          if (!canMoveFolder(owned, folderId, parentId)) {
            throw new BadRequestException('A folder cannot go inside itself or one of its subfolders');
          }
        }
        const [folder] = await tx
          .update(folders)
          .set(changes)
          .where(and(eq(folders.id, folderId), eq(folders.userId, userId)))
          .returning(folderColumns);
        return folder;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  /** Whether the user had the folder. Its subfolders go too; every book in them stays on the shelf, loose. */
  async delete(userId: string, folderId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(folders)
      .where(and(eq(folders.id, folderId), eq(folders.userId, userId)))
      .returning({ id: folders.id });
    return deleted.length > 0;
  }

  async isOwned(userId: string, folderId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: folders.id })
      .from(folders)
      .where(and(eq(folders.id, folderId), eq(folders.userId, userId)));
    return rows.length > 0;
  }
}

export function unknownFolder(): BadRequestException {
  return new BadRequestException('Unknown folder');
}

function mapWriteError(error: unknown): unknown {
  if (isUniqueViolation(error)) return new ConflictException('There is already a folder with this name here');
  if (isForeignKeyViolation(error)) return unknownFolder();
  return error;
}
