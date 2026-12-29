/**
 * Links from a note or notebook to somewhere in the student's own library:
 * a page of a book, a book (opened where they left off), or a notebook.
 * They are written as Markdown links with an app path, `[زاد المستقنع، صفحة 12](/books/<id>/pages/12)`,
 * so they read as text anywhere and work as links in the app.
 */
export type InternalLink =
  | { kind: 'page'; bookId: string; pageIndex: number }
  | { kind: 'book'; bookId: string }
  | { kind: 'notebook'; notebookId: string };

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PAGE_PATH = new RegExp(`^/books/(${UUID})/pages/([1-9]\\d{0,6})$`, 'i');
const BOOK_PATH = new RegExp(`^/books/(${UUID})$`, 'i');
const NOTEBOOK_PATH = new RegExp(`^/notebooks/(${UUID})$`, 'i');

/** Matches the target of an internal link inside `(...)`, for parsers. */
export const INTERNAL_HREF_SOURCE = `/(?:books/${UUID}(?:/pages/[1-9]\\d{0,6})?|notebooks/${UUID})`;

export function internalHref(link: InternalLink): string {
  if (link.kind === 'page') return `/books/${link.bookId}/pages/${link.pageIndex}`;
  if (link.kind === 'book') return `/books/${link.bookId}`;
  return `/notebooks/${link.notebookId}`;
}

/** The link an app path names, or null when it is not one of the library's own. */
export function parseInternalHref(href: string): InternalLink | null {
  const page = PAGE_PATH.exec(href);
  if (page) return { kind: 'page', bookId: page[1].toLowerCase(), pageIndex: Number(page[2]) };
  const book = BOOK_PATH.exec(href);
  if (book) return { kind: 'book', bookId: book[1].toLowerCase() };
  const notebook = NOTEBOOK_PATH.exec(href);
  return notebook ? { kind: 'notebook', notebookId: notebook[1].toLowerCase() } : null;
}

/** The Markdown for a link, with brackets in the label kept from closing it early. */
export function formatInternalLink(label: string, link: InternalLink): string {
  const safe = label.replace(/[[\]]/g, (bracket) => (bracket === '[' ? '(' : ')')).replace(/\s+/g, ' ').trim();
  return `[${safe}](${internalHref(link)})`;
}
