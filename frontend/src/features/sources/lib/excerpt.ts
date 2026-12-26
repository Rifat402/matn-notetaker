import { normalizeArabic } from '@matn/contracts';

/**
 * A short window of `text` around the first place `query` occurs, compared
 * without harakat as the server does, so a hadith found by its matn is shown
 * by its matn rather than the opening of its isnad.
 */
export function excerptAround(text: string, query: string | undefined, radius = 60): string {
  const at = query ? findFolded(text, query) : -1;
  const from = at < 0 ? 0 : Math.max(0, at - radius);
  const to = Math.min(text.length, (at < 0 ? 0 : at) + radius * 2);
  const head = from > 0 ? '… ' : '';
  const tail = to < text.length ? ' …' : '';
  return head + text.slice(from, to).trim() + tail;
}

/** Index in `text` where `query` starts, ignoring harakat and hamza forms; -1 when absent. */
function findFolded(text: string, query: string): number {
  const needle = normalizeArabic(query);
  if (!needle) return -1;
  let folded = '';
  const origin: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const char = normalizeArabic(text[index]);
    folded += char;
    for (let n = 0; n < char.length; n += 1) origin.push(index);
  }
  const found = folded.indexOf(needle);
  return found < 0 ? -1 : origin[found];
}
