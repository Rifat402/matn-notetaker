import { findMatches, type BookPageDto, type RangedAnnotationKind } from '@matn/contracts';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useShelf } from '../library/hooks';
import { MarginNotes } from './components/MarginNotes';
import { PaperPage, type PageFinds } from './components/PaperPage';
import { ReaderTopBar } from './components/ReaderTopBar';
import { SearchPanel } from './components/SearchPanel';
import { TocDrawer } from './components/TocDrawer';
import { Toolbar } from './components/Toolbar';
import { useCreateAnnotation, useDeleteAnnotation, useUpdateAnnotation } from './hooks/useAnnotationMutations';
import { useBook, useBookPage, usePageAnnotations, usePrefetchPage } from './hooks/useBookQueries';
import { useBookSearch, type BookSearch } from './hooks/useBookSearch';
import { useReaderShortcuts } from './hooks/useReaderShortcuts';
import { useReadingPosition } from './hooks/useReadingPosition';
import type { TextOffsets } from './lib/selection';
import { useReaderStore } from './readerStore';
import styles from './ReaderPage.module.css';

/** Opens a book at its bookmark: the page last read, or the first page of one never opened. */
export function BookBookmark() {
  const bookId = useParams().bookId!;
  const shelf = useShelf();
  if (shelf.isPending) return <Spinner label="Opening the book…" />;
  const entry = shelf.data?.find((candidate) => candidate.book.id === bookId);
  return <Navigate to={`/books/${bookId}/pages/${entry?.lastPageIndex ?? 1}`} replace />;
}

export function ReaderPage() {
  const params = useParams();
  const bookId = params.bookId!;
  const pageIndex = Number(params.pageIndex);
  if (!Number.isInteger(pageIndex) || pageIndex < 1) return <Navigate to={`/books/${bookId}/pages/1`} replace />;
  return <Reader key={bookId} bookId={bookId} pageIndex={pageIndex} />;
}

function Reader({ bookId, pageIndex }: { bookId: string; pageIndex: number }) {
  const navigate = useNavigate();
  const book = useBook(bookId);
  const page = useBookPage(bookId, pageIndex);
  const annotations = usePageAnnotations(bookId, pageIndex);
  const { tool, color, fontScale, panel, activeAnnotationId, setActiveAnnotation, closePanel, openPanel } = useReaderStore();
  const paperRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pageRef = { bookId, pageIndex };
  const create = useCreateAnnotation(pageRef);
  const update = useUpdateAnnotation(pageRef);
  const remove = useDeleteAnnotation(pageRef);
  const pageCount = book.data?.pageCount ?? pageIndex;

  /**
   * The page shown, or the one the reader is already on its way to: a key pressed
   * before the next page has rendered turns on from there, not from the page
   * still on screen, so quick presses neither skip nor lose a page.
   */
  const headingTo = useRef(pageIndex);
  useEffect(() => {
    headingTo.current = pageIndex;
  }, [pageIndex]);

  const goTo = useCallback(
    (target: number) => {
      if (target < 1 || target > pageCount) return;
      headingTo.current = target;
      setActiveAnnotation(null);
      navigate(`/books/${bookId}/pages/${target}`);
    },
    [bookId, pageCount, navigate, setActiveAnnotation],
  );

  const search = useBookSearch(bookId, goTo);
  const searching = panel === 'search';
  const found = usePageFinds(searching ? search : null, page.data);

  useReaderShortcuts({ onNextPage: () => goTo(headingTo.current + 1), onPreviousPage: () => goTo(headingTo.current - 1) });
  useFindShortcut(() => {
    openPanel('search');
    // Already open: put the caret back in the box, with its words selected to type over.
    requestAnimationFrame(() => searchInputRef.current?.select());
  });
  useReadingPosition(bookId, pageIndex);
  usePrefetchPage(bookId, page.isSuccess && pageIndex < pageCount ? pageIndex + 1 : null);

  if (book.isPending) return <Spinner label="Opening the book…" />;
  if (book.isError) return <ErrorMessage error={book.error} />;

  const mark = (kind: RangedAnnotationKind, offsets: TextOffsets) =>
    create.mutate(
      { kind, color, ...offsets },
      { onSuccess: (annotation) => kind === 'note' && setActiveAnnotation(annotation.id) },
    );

  const marginNotes = (annotations.data ?? []).filter(
    (a) => a.kind !== 'ink' && (a.kind === 'note' || a.body !== null || a.id === activeAnnotationId),
  );

  return (
    <div className={styles.reader}>
      <ReaderTopBar book={book.data} pageIndex={pageIndex} onGoTo={goTo} />
      <div className={`${styles.desk} ${panel ? styles.withPanel : ''}`}>
        <div className={styles.tools}>
          {panel === 'contents' && <TocDrawer book={book.data} currentPage={pageIndex} onNavigate={closePanel} />}
          {searching && <SearchPanel search={search} currentPage={pageIndex} inputRef={searchInputRef} onClose={closePanel} />}
          <Toolbar />
        </div>
        <main className={styles.spread}>
          {page.isPending && <Spinner label="Turning the page…" />}
          {page.isError && <ErrorMessage error={page.error} />}
          {create.isError && <ErrorMessage error={create.error} />}
          {page.data && (
            <>
              <MarginNotes
                notes={marginNotes}
                pageText={page.data.body}
                paperRef={paperRef}
                activeId={activeAnnotationId}
                layoutKey={`${fontScale}-${page.data.body.length}`}
                onActivate={setActiveAnnotation}
                onChange={(id, changes) => update.mutate({ id, changes })}
                onDelete={(id) => remove.mutate(id)}
              />
              <PaperPage
                page={page.data}
                annotations={annotations.data ?? []}
                tool={tool}
                color={color}
                fontScale={fontScale}
                activeId={activeAnnotationId}
                paperRef={paperRef}
                found={found}
                onMark={mark}
                onStroke={(inkPath) => create.mutate({ kind: 'ink', color, inkPath })}
                onSelectAnnotation={setActiveAnnotation}
                onErase={(id) => remove.mutate(id)}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/** Ctrl+F (⌘F) searches the book rather than only the page on screen. */
function useFindShortcut(onFind: () => void) {
  const latest = useRef(onFind);
  useEffect(() => {
    latest.current = onFind;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        latest.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/** The open search's matches on the page shown, found the same way the server found them. */
function usePageFinds(search: BookSearch | null, page: BookPageDto | undefined): PageFinds | undefined {
  const query = search?.searchable ? search.query : '';
  const activeHit = search?.activeHit ?? null;
  const body = useMemo(() => (page && query ? findMatches(page.body, query) : []), [page, query]);
  const footnotes = useMemo(() => (page?.footnotes && query ? findMatches(page.footnotes, query) : []), [page, query]);
  return useMemo(() => {
    if (!page || !query) return undefined;
    const active = activeHit && activeHit.pageIndex === page.pageIndex ? { part: activeHit.part, ordinal: activeHit.ordinal } : null;
    return { body, footnotes, active };
  }, [page, query, body, footnotes, activeHit]);
}
