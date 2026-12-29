import { toWesternDigits } from '@matn/contracts';
import { COMMAND_PATTERN, foldName, SEPARATOR, unquote, type CommandInfo } from './sourceCommand';

/**
 * A `\` command that links to the student's own library rather than quoting
 * a source: `\link.زاد` for a book or notebook (`\link.زاد:112` for a page of
 * it), and `\page.40` for a page of the book the note is written in.
 */
export type LinkCommand =
  /** Words of a title to find on the shelf, and the page to link to, if one is typed after a colon. */
  | { kind: 'link'; start: number; end: number; text: string; page: number | null }
  /** A page of the book the note is in; null for the page the note is on. */
  | { kind: 'page'; start: number; end: number; page: number | null };

export const LINK_COMMANDS: readonly CommandInfo[] = [
  { id: 'link', command: 'link', title: 'رابط إلى كتاب أو دفتر', example: '\\link.زاد:112' },
  { id: 'page', command: 'page', title: 'رابط إلى صفحة من هذا الكتاب', example: '\\page.40' },
];

const ALIASES: Record<LinkCommand['kind'], readonly string[]> = {
  link: ['link', 'book', 'notebook', 'رابط', 'كتاب', 'دفتر'],
  page: ['page', 'صفحة', 'ص'],
};

const KIND_BY_NAME = new Map(
  Object.entries(ALIASES).flatMap(([kind, names]) => names.map((name) => [foldName(name), kind as LinkCommand['kind']] as const)),
);

/** What the student can link to where they are writing: `\page` needs a book page to be in. */
export interface LinkScope {
  inBook: boolean;
}

/** The link commands whose names (in either language) start with what was typed. */
export function matchingLinkCommands(prefix: string, scope: LinkScope): CommandInfo[] {
  const typed = foldName(prefix);
  return LINK_COMMANDS.filter(
    (info) => (info.id !== 'page' || scope.inBook) && ALIASES[info.id as LinkCommand['kind']].some((name) => foldName(name).startsWith(typed)),
  );
}

const DIGITS = /^[\d٠-٩۰-۹]+$/;
/** "زاد المستقنع:112": the words, then an optional colon and page. */
const TITLE_AND_PAGE = /^(.*?)\s*[:：]\s*([\d٠-٩۰-۹]*)\s*$/;

/** The link command the caret is in, or null when it is in no link command. */
export function findLinkCommand(value: string, caret: number): LinkCommand | null {
  const match = COMMAND_PATTERN.exec(value.slice(0, caret));
  if (!match) return null;
  const body = match[1];
  const separator = SEPARATOR.exec(body);
  if (!separator) return null;
  const kind = KIND_BY_NAME.get(foldName(body.slice(0, separator.index)));
  if (!kind) return null;
  const span = { start: caret - match[0].length, end: caret };
  const argument = body.slice(separator.index + 1).trim();

  if (kind === 'page') {
    if (argument === '') return { kind, ...span, page: null };
    return DIGITS.test(argument) ? { kind, ...span, page: pageNumber(argument) } : null;
  }
  const titled = TITLE_AND_PAGE.exec(argument);
  const words = titled ? titled[1] : argument;
  const text = (unquote(words) ?? words).trim();
  return { kind, ...span, text, page: titled?.[2] ? pageNumber(titled[2]) : null };
}

/** A typed page number, or null for one that is not a page (0). */
function pageNumber(digits: string): number | null {
  const page = Number(toWesternDigits(digits));
  return page >= 1 ? page : null;
}
