/** Port: turns a self-contained HTML document into PDF bytes. */
export abstract class PdfRenderer {
  abstract render(html: string): Promise<Uint8Array>;
}
