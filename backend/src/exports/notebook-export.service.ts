import { Injectable } from '@nestjs/common';
import type { UserDto } from '@matn/contracts';
import { NotebooksService } from '../notebooks/notebooks.service.js';
import { renderNotebookDocument } from './notebook-document.template.js';
import { PdfRenderer } from './pdf-renderer.js';

@Injectable()
export class NotebookExportService {
  constructor(
    private readonly notebooks: NotebooksService,
    private readonly renderer: PdfRenderer,
  ) {}

  /** A student's notebook as a PDF; someone else's is a 404. */
  async exportPdf(user: UserDto, notebookId: string): Promise<Uint8Array> {
    const notebook = await this.notebooks.get(user.id, notebookId);
    return this.renderer.render(
      renderNotebookDocument({ title: notebook.title, body: notebook.body, ownerName: user.displayName, generatedAt: new Date() }),
    );
  }
}
