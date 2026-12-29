import { formatInternalLink, type BookDto, type InternalLink, type ShelfEntryDto } from '@matn/contracts';
import { useShelf } from '../library/hooks';
import { bookMatches, searchWords, sortEntries } from '../library/lib/shelfSearch';
import type { LinkCommand } from './lib/linkCommand';

/** Where the note being written is: a page of a book. Notebooks have none. */
export interface LinkPlace {
  bookId: string;
  pageIndex: number;
}

/** Something the panel can link to, and the Markdown it writes for it. */
export interface LinkOption {
  key: string;
  title: string;
  /** What the link opens, in a few words: "page 112", "where you left off", "notebook". */
  detail: string;
  markdown: string;
}

export interface LinkResults {
  options: LinkOption[];
  isLoading: boolean;
  /** Why there is nothing to choose, when that needs saying. */
  problem: string | null;
}

const MAX_OPTIONS = 8;

/** Arabic, as the student cites: "زاد المستقنع، صفحة ١١٢" reads naturally beside the matn. */
const pageLabel = (page: number) => `صفحة ${page}`;

/**
 * The books and notebooks a `\link` or `\page` command can point to, from
 * the student's shelf: matches for the words typed (recently read first), or
 * the books read most recently when nothing is typed yet.
 */
export function useLinkOptions(command: LinkCommand | null, place: LinkPlace | undefined): LinkResults {
  const shelf = useShelf({ enabled: command !== null });
  if (!command) return { options: [], isLoading: false, problem: null };
  if (!shelf.data) return { options: [], isLoading: shelf.isPending, problem: null };
  const books = uniqueBooks(sortEntries(shelf.data, 'read'));

  if (command.kind === 'page') {
    if (!place) return { options: [], isLoading: false, problem: '\\page links within a book; in a notebook, use \\link.title:page' };
    const book = books.find((candidate) => candidate.id === place.bookId);
    const page = command.page ?? place.pageIndex;
    if (book && page > book.pageCount) return { options: [], isLoading: false, problem: `This book has only ${book.pageCount} pages` };
    const link: InternalLink = { kind: 'page', bookId: place.bookId, pageIndex: page };
    const detail = command.page === null ? 'the page this note is on' : 'in this book';
    return { options: [{ key: `page:${page}`, title: pageLabel(page), detail, markdown: formatInternalLink(pageLabel(page), link) }], isLoading: false, problem: null };
  }

  const words = searchWords(command.text);
  const found = books.filter((book) => bookMatches(book, words));
  const reachable = command.page === null ? found : found.filter((book) => book.source !== 'notebook' && command.page! <= book.pageCount);
  if (found.length === 0) return { options: [], isLoading: false, problem: words.length ? 'Nothing on your shelf has that title' : 'Your shelf is empty' };
  if (reachable.length === 0) return { options: [], isLoading: false, problem: `No book here has a page ${command.page}` };
  return {
    options: reachable.slice(0, MAX_OPTIONS).map((book) => optionFor(book, command.page)),
    isLoading: false,
    problem: null,
  };
}

function optionFor(book: BookDto, page: number | null): LinkOption {
  if (book.source === 'notebook') {
    return { key: book.id, title: book.title, detail: 'notebook', markdown: formatInternalLink(book.title, { kind: 'notebook', notebookId: book.id }) };
  }
  if (page !== null) {
    return {
      key: `${book.id}:${page}`,
      title: book.title,
      detail: `page ${page}`,
      markdown: formatInternalLink(`${book.title}، ${pageLabel(page)}`, { kind: 'page', bookId: book.id, pageIndex: page }),
    };
  }
  return {
    key: book.id,
    title: book.title,
    detail: book.authorName ? `${book.authorName} · opens where you left off` : 'opens where you left off',
    markdown: formatInternalLink(book.title, { kind: 'book', bookId: book.id }),
  };
}

/** Each book once, though it may sit in several folders. */
function uniqueBooks(entries: readonly ShelfEntryDto[]): BookDto[] {
  const seen = new Set<string>();
  return entries.flatMap((entry) => (seen.has(entry.book.id) ? [] : (seen.add(entry.book.id), [entry.book])));
}
