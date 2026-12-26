import { PdfRenderer, type LayoutBox } from '../../src/exports/pdf-renderer.js';

/**
 * Records the HTML it was asked to print or measure and answers with a tiny
 * PDF stand-in. Everything it measures sits at the top-left of a 100px-wide
 * column, so every note shares one line and goes to the left margin.
 */
export class FakePdfRenderer extends PdfRenderer {
  readonly documents: string[] = [];
  readonly measured: string[] = [];

  async render(html: string): Promise<Uint8Array> {
    this.documents.push(html);
    return new TextEncoder().encode('%PDF-1.7 fake');
  }

  async measure(html: string): Promise<Map<string, LayoutBox>> {
    this.measured.push(html);
    const keys = [...html.matchAll(/data-measure="([^"]+)"/g)].map((match) => match[1]);
    return new Map(keys.map((key) => [key, { top: 0, left: 0, width: 100, height: 10 }]));
  }
}
