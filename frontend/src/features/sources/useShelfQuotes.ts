import { contextAround, findMatches, foldQuery, TEXT_SEARCH_MIN_LENGTH, type BookDto } from '@matn/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import { useShelf } from '../library/hooks';
import { fetchNotebook } from '../notebooks/api';
import { searchBook } from '../reader/api';
import { formatQuote, quotePlace } from './lib/quoteCitation';
import { shelfBooks } from './lib/shelfBooks';
import { matchingTitles, resolveTitle, type ShelfQuoteCommand } from './lib/shelfQuoteCommand';

/** A place a quote was found, and what choosing it writes. */
export interface QuoteOption {
  key: string;
  /** Where it is: "ج1 ص12", or the notebook's title. */
  place: string;
  before: string;
  match: string;
  after: string;
  markdown: string;
}

export interface ShelfQuoteResults {
  /** Books and notebooks to choose between, while a title is typed or when it fits several. */
  titles: BookDto[];
  /** The book or notebook the typed title names, once it names exactly one. */
  book: BookDto | null;
  quotes: QuoteOption[];
  isLoading: boolean;
  /** Why there is nothing to choose, when that needs saying. */
  problem: string | null;
  /** Something to know about the list: it is cut short, or only part of the book was searched. */
  note: string | null;
}

const TYPING_DEBOUNCE_MS = 300;
const MAX_QUOTES = 20;
/** Pages are stored as they are read, so a search stays fresh for a short while only. */
const SEARCH_STALE_MS = 30_000;
const NOTHING: ShelfQuoteResults = { titles: [], book: null, quotes: [], isLoading: false, problem: null, note: null };

/**
 * What a `\title."words"` command finds: the book or notebook the title names
 * on the shelf, then the places in it where the words are written. Books are
 * searched by the server like the reader's search; a notebook's own text is
 * searched here.
 * `prefix` is a single word typed after `\` while commands are still listed:
 * the titles it starts are offered beside them.
 */
export function useShelfQuotes(command: ShelfQuoteCommand | null, prefix: string | null): ShelfQuoteResults {
  const shelf = useShelf({ enabled: command !== null || Boolean(prefix) });
  const books = shelf.data ? shelfBooks(shelf.data) : [];
  const match = command?.kind === 'quote' && shelf.data ? resolveTitle(books, command.title) : null;
  const book = match?.kind === 'one' ? match.book : null;
  const words = command?.kind === 'quote' && foldQuery(command.text).length >= TEXT_SEARCH_MIN_LENGTH ? command.text : '';
  const settled = useDebouncedValue(words, TYPING_DEBOUNCE_MS);
  const ready = words !== '' && settled === words;
  const isNotebook = book?.source === 'notebook';

  const bookSearch = useQuery({
    queryKey: queryKeys.bookSearch(book?.id ?? '', settled),
    queryFn: ({ signal }) => searchBook(book!.id, settled, signal),
    enabled: ready && book !== null && !isNotebook,
    staleTime: SEARCH_STALE_MS,
    placeholderData: keepPreviousData,
  });
  const notebook = useQuery({
    queryKey: queryKeys.notebook(book?.id ?? ''),
    queryFn: () => fetchNotebook(book!.id),
    enabled: words !== '' && isNotebook,
  });

  if (!command && !prefix) return NOTHING;
  if (!shelf.data) return { ...NOTHING, isLoading: shelf.isPending };
  if (!command || command.kind === 'titles') {
    const titles = matchingTitles(books, command ? command.prefix : prefix!);
    return { ...NOTHING, titles, problem: command && titles.length === 0 ? 'Nothing on your shelf has a title like that' : null };
  }
  if (match?.kind === 'none') return { ...NOTHING, problem: `Nothing on your shelf is called “${command.title}”` };
  if (match?.kind === 'several') return { ...NOTHING, titles: match.books.slice(0, 8), problem: `Several titles fit “${command.title}”: choose one` };
  if (!book) return NOTHING;
  if (!words) return { ...NOTHING, book };

  if (isNotebook) {
    if (!notebook.data) return { ...NOTHING, book, isLoading: notebook.isPending, problem: notebook.isError ? 'This notebook could not be opened' : null };
    const found = findMatches(notebook.data.body, words, MAX_QUOTES + 1);
    const quotes = found.slice(0, MAX_QUOTES).map((at, index) => {
      const context = contextAround(notebook.data.body, at);
      return { key: `${at.start}`, place: index === 0 ? book.title : '', ...context, markdown: formatQuote(book, context.match) };
    });
    return { ...NOTHING, book, quotes, problem: quotes.length ? null : 'Those words are not in this notebook', note: found.length > MAX_QUOTES ? 'Showing the first 20: add words to narrow it down' : null };
  }

  if (bookSearch.isError) return { ...NOTHING, book, problem: 'This book could not be searched just now' };
  const result = bookSearch.data;
  if (!ready || !result) return { ...NOTHING, book, isLoading: true };
  const quotes = result.hits.slice(0, MAX_QUOTES).map((hit) => ({
    key: `${hit.pageIndex}:${hit.part}:${hit.ordinal}`,
    place: quotePlace(hit),
    before: hit.before,
    match: hit.match,
    after: hit.after,
    markdown: formatQuote(book, hit.match, hit),
  }));
  const partial = result.storedPages < result.pageCount;
  const coverage = partial ? `Only the ${result.storedPages} of ${result.pageCount} pages opened so far were searched.` : null;
  const more = result.hits.length > MAX_QUOTES || result.truncated ? `Showing the first ${MAX_QUOTES}: add words to narrow it down.` : null;
  return {
    ...NOTHING,
    book,
    quotes,
    isLoading: bookSearch.isFetching && bookSearch.isPlaceholderData,
    problem: quotes.length ? null : partial ? `Not found in the pages opened so far (${result.storedPages} of ${result.pageCount})` : 'Those words are not in this book',
    note: quotes.length ? [more, coverage].filter(Boolean).join(' ') || null : null,
  };
}
