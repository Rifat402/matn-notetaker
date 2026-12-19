import type { ShamelaPage } from './shamela-page.js';

/**
 * Port to al-Maktaba al-Shamela. The app depends on this abstraction; the
 * HTTP adapter is bound in ShamelaModule and tests bind a fake.
 */
export abstract class ShamelaGateway {
  abstract fetchPage(shamelaBookId: number, pageIndex: number): Promise<ShamelaPage>;
}
