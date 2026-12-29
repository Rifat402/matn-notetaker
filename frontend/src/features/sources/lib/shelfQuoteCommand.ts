import type { BookDto } from '@matn/contracts';
import { searchWords } from '../../library/lib/shelfSearch';
import { COMMAND_PATTERN, foldName, SEPARATOR, unquote } from './sourceCommand';

/**
 * A `\` command that quotes one of the student's own books or notebooks by
 * its title, as written in that title's language: `\زاد المستقنع."الماء طهور"`.
 * The built-in commands (\quran, \bukhari, \link…) are tried first, so a title
 * is only read as one when it is not one of their names.
 */
export type ShelfQuoteCommand =
  /** A title of several words still being typed, before the full stop. */
  | { kind: 'titles'; start: number; end: number; prefix: string }
  /** A title, then the words to find in it: empty until some are typed. */
  | { kind: 'quote'; start: number; end: number; title: string; text: string };

/** The full stop that ends the title: the one before the opening quote, so a title may contain one. */
const TITLE_END = /[.٫]\s*(?=["«“])/;

export function findShelfQuoteCommand(value: string, caret: number): ShelfQuoteCommand | null {
  const match = COMMAND_PATTERN.exec(value.slice(0, caret));
  if (!match) return null;
  const body = match[1];
  if (body === '' || /^\s/.test(body)) return null;
  const span = { start: caret - match[0].length, end: caret };
  const end = TITLE_END.exec(body) ?? SEPARATOR.exec(body);
  if (!end) return /\s/.test(body) ? { kind: 'titles', ...span, prefix: body } : null;
  const title = body.slice(0, end.index).trim();
  if (!title) return null;
  const argument = body.slice(end.index + 1).trimStart();
  return { kind: 'quote', ...span, title, text: (unquote(argument) ?? argument).trim() };
}

/** What a typed title names on the shelf. */
export type TitleMatch = { kind: 'one'; book: BookDto } | { kind: 'several'; books: BookDto[] } | { kind: 'none' };

/**
 * The book or notebook a typed title means: the one with exactly that title,
 * else the only one whose title starts with it, else the only one whose title
 * holds all its words. Harakat, hamza forms and case are ignored.
 */
export function resolveTitle(books: readonly BookDto[], typed: string): TitleMatch {
  const folded = foldName(typed);
  const words = searchWords(typed);
  const tiers = [
    books.filter((book) => foldName(book.title) === folded),
    books.filter((book) => foldName(book.title).startsWith(folded)),
    books.filter((book) => words.every((word) => foldName(book.title).includes(foldName(word)))),
  ];
  for (const tier of tiers) {
    if (tier.length === 1) return { kind: 'one', book: tier[0] };
    if (tier.length > 1) return { kind: 'several', books: tier };
  }
  return { kind: 'none' };
}

/** Titles on the shelf that start with what was typed, or have a word that does: for the list of commands. */
export function matchingTitles(books: readonly BookDto[], prefix: string, limit = 6): BookDto[] {
  const folded = foldName(prefix);
  if (!folded) return [];
  return books
    .filter((book) => foldName(book.title).startsWith(folded) || book.title.split(/\s+/).some((word) => foldName(word).startsWith(folded)))
    .slice(0, limit);
}

/** The text a chosen title becomes: the command with the title in full, ready for the quote. */
export const titleCommand = (title: string, text = '') => `\\${title}."${text}`;
