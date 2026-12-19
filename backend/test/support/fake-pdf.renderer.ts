import { PdfRenderer } from '../../src/exports/pdf-renderer.js';

/** Records the HTML it was asked to print and answers with a tiny PDF stand-in. */
export class FakePdfRenderer extends PdfRenderer {
  readonly documents: string[] = [];

  async render(html: string): Promise<Uint8Array> {
    this.documents.push(html);
    return new TextEncoder().encode('%PDF-1.7 fake');
  }
}
