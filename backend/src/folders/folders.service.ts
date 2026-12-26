import { Injectable, NotFoundException } from '@nestjs/common';
import type { FolderDto, FolderWithCountDto } from '@matn/contracts';
import { FoldersRepository, unknownFolder, type FolderChanges } from './folders.repository.js';

@Injectable()
export class FoldersService {
  constructor(private readonly folders: FoldersRepository) {}

  list(userId: string): Promise<FolderWithCountDto[]> {
    return this.folders.list(userId);
  }

  async create(userId: string, name: string, parentId: string | null): Promise<FolderDto> {
    if (parentId) await this.assertOwned(userId, parentId);
    return this.folders.create(userId, name, parentId);
  }

  async update(userId: string, folderId: string, changes: FolderChanges): Promise<FolderDto> {
    const folder = await this.folders.update(userId, folderId, changes);
    if (!folder) throw folderNotFound();
    return folder;
  }

  async delete(userId: string, folderId: string): Promise<void> {
    if (!(await this.folders.delete(userId, folderId))) throw folderNotFound();
  }

  /** Rejects a folder id that is unknown or belongs to someone else. */
  async assertOwned(userId: string, folderId: string): Promise<void> {
    if (!(await this.folders.isOwned(userId, folderId))) throw unknownFolder();
  }
}

function folderNotFound(): NotFoundException {
  return new NotFoundException('Folder not found');
}
