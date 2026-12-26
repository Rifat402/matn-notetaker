/** Where an element was laid out, in CSS px from the top-left of the document. */
export interface LayoutBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Port: lays out and prints self-contained HTML documents. */
export abstract class PdfRenderer {
  abstract render(html: string): Promise<Uint8Array>;

  /**
   * Lays the document out without printing it and answers the box of every
   * element carrying a `data-measure` attribute, keyed by that attribute's value.
   */
  abstract measure(html: string): Promise<Map<string, LayoutBox>>;
}
