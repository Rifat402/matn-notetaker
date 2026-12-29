import { normalizeArabic } from '@matn/contracts';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

/** A LIKE pattern matching the normalized form of `query` anywhere in a value. */
export function toContainsPattern(query: string): string {
  return `%${escapeLike(normalizeArabic(query))}%`;
}

/**
 * A LIKE pattern matching the normalized words of `query` in order, whatever
 * lies between them (a line break, several spaces). It finds a superset of
 * the places the words stand next to each other.
 */
export function toWordsPattern(query: string): string {
  const words = normalizeArabic(query).split(/\s+/).filter(Boolean).map(escapeLike);
  return `%${words.join('%')}%`;
}
