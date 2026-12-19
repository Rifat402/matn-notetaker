import { normalizeArabic } from '@matn/contracts';

/** A LIKE pattern matching the normalized form of `query` anywhere in a value. */
export function toContainsPattern(query: string): string {
  const escaped = normalizeArabic(query).replace(/[\\%_]/g, (char) => `\\${char}`);
  return `%${escaped}%`;
}
