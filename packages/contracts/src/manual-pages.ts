/** A line holding only three or more dashes, or a form feed, starts a new page. */
const PAGE_BREAK_PATTERN = /\r?\n[ \t]*-{3,}[ \t]*\r?\n|\f/;

export function splitManualPages(text: string): string[] {
  return text
    .split(PAGE_BREAK_PATTERN)
    .map((page) => page.replace(/\r\n/g, '\n').trim())
    .filter((page) => page.length > 0);
}
