const BOOK_URL_PATTERN = /shamela\.ws\/book\/(\d+)/i;
const BOOK_NUMBER_PATTERN = /^\d+$/;

/**
 * Reads a Shamela book number from what a student pastes: the bare number
 * ("9771") or any shamela.ws link to the book or one of its pages.
 */
export function parseShamelaReference(input: string): number | null {
  const trimmed = input.trim();
  const fromUrl = BOOK_URL_PATTERN.exec(trimmed)?.[1];
  const candidate = fromUrl ?? (BOOK_NUMBER_PATTERN.test(trimmed) ? trimmed : undefined);
  if (candidate === undefined) return null;
  const bookId = Number(candidate);
  return Number.isSafeInteger(bookId) && bookId > 0 ? bookId : null;
}
