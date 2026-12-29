import { normalizeArabic } from './arabic.js';

/** A run of text that matched a search, as offsets into the original text (end exclusive). */
export interface TextMatch {
  start: number;
  end: number;
}

/** Searches shorter than this match too much of a book to be useful. */
export const TEXT_SEARCH_MIN_LENGTH = 2;

const MARK = /[\u064B-\u065F\u0670\u0640]/;
const SPACE = /\s/;

interface FoldedText {
  /** The text as search sees it: no harakat, letter forms folded, lower case, one space per gap. */
  text: string;
  /** For each character of `text`, where it starts in the original. */
  origin: number[];
}

/** Folds text the way normalizeArabic() does, remembering where each folded character came from. */
function fold(text: string): FoldedText {
  let folded = '';
  const origin: number[] = [];
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (MARK.test(char)) continue;
    if (SPACE.test(char)) {
      if (folded.endsWith(' ')) continue;
      folded += ' ';
    } else {
      const lower = normalizeArabic(char).toLowerCase();
      folded += lower.length === 1 ? lower : char;
    }
    origin.push(index);
  }
  return { text: folded, origin };
}

/** The query as search compares it, or '' when it has nothing to search for. */
export function foldQuery(query: string): string {
  return fold(query.trim()).text;
}

/**
 * Every place `query` occurs in `text`, ignoring harakat, tatweel, hamza and
 * alef forms, letter case, and how words are spaced or broken across lines,
 * the same way the notes search does. Each match keeps the vowel marks of
 * its last letter, so highlighting it covers the whole word as written.
 */
export function findMatches(text: string, query: string, limit = Number.POSITIVE_INFINITY): TextMatch[] {
  const needle = foldQuery(query);
  if (!needle) return [];
  const haystack = fold(text);
  const matches: TextMatch[] = [];
  for (let at = haystack.text.indexOf(needle); at !== -1 && matches.length < limit; at = haystack.text.indexOf(needle, at + needle.length)) {
    const start = haystack.origin[at];
    let end = haystack.origin[at + needle.length - 1] + 1;
    while (end < text.length && MARK.test(text[end])) end++;
    matches.push({ start, end });
  }
  return matches;
}

/** The text around a match, cut at word boundaries, with "…" where it was cut. */
export function contextAround(text: string, match: TextMatch, reach = 60): { before: string; match: string; after: string } {
  let from = Math.max(0, match.start - reach);
  let to = Math.min(text.length, match.end + reach);
  if (from > 0) {
    const space = text.indexOf(' ', from);
    if (space !== -1 && space < match.start) from = space + 1;
  }
  if (to < text.length) {
    const space = text.lastIndexOf(' ', to);
    if (space > match.end) to = space;
  }
  const flatten = (part: string) => part.replace(/\s+/g, ' ');
  return {
    before: (from > 0 ? '…' : '') + flatten(text.slice(from, match.start)),
    match: flatten(text.slice(match.start, match.end)),
    after: flatten(text.slice(match.end, to)) + (to < text.length ? '…' : ''),
  };
}
