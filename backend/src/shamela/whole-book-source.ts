import type { ShamelaPage } from './shamela-page.js';

/**
 * Port to a source that can hand over a whole book quickly. A local library
 * can, so its books are copied in full at import and stay readable without
 * it; shamela.ws cannot be asked for that, so its books are read page by page.
 */
export abstract class WholeBookSource {
  abstract readonly enabled: boolean;
  /** Up to `count` consecutive pages from `from`, fewer at the end of the book. */
  abstract fetchPages(shamelaBookId: number, from: number, count: number): Promise<ShamelaPage[]>;
}
