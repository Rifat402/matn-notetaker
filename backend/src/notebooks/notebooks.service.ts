import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreateNotebookInput, NotebookDto } from '@matn/contracts';
import { FoldersService } from '../folders/folders.service.js';
import { ShelfService } from '../shelf/shelf.service.js';
import { NotebooksRepository, type NotebookChanges } from './notebooks.repository.js';

/**
 * Each student's notebooks: Markdown texts of their own that sit on the
 * shelf as books do, so folders, moving and copying treat them alike.
 */
@Injectable()
export class NotebooksService {
  constructor(
    private readonly notebooks: NotebooksRepository,
    private readonly folders: FoldersService,
    private readonly shelf: ShelfService,
  ) {}

  async get(userId: string, notebookId: string): Promise<NotebookDto> {
    return (await this.notebooks.find(userId, notebookId)) ?? notFound();
  }

  /** A new notebook, put on the shelf where the student is: in a folder of theirs, or at the top. */
  async create(userId: string, input: CreateNotebookInput): Promise<NotebookDto> {
    const folderId = input.folderId ?? null;
    if (folderId) await this.folders.assertOwned(userId, folderId);
    const notebook = await this.notebooks.create(userId, input.title, input.body);
    await this.shelf.place(userId, notebook.id, folderId);
    return notebook;
  }

  async update(userId: string, notebookId: string, changes: NotebookChanges): Promise<NotebookDto> {
    return (await this.notebooks.update(userId, notebookId, changes)) ?? notFound();
  }

  async delete(userId: string, notebookId: string): Promise<void> {
    if (!(await this.notebooks.delete(userId, notebookId))) notFound();
  }
}

/** Someone else's notebook is answered like a missing one, so its existence stays private. */
function notFound(): never {
  throw new NotFoundException('Notebook not found');
}
