import type { RangedAnnotationKind } from '@matn/contracts';
import { useCallback, useRef } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { MarginNotes } from './components/MarginNotes';
import { PaperPage } from './components/PaperPage';
import { ReaderTopBar } from './components/ReaderTopBar';
import { TocDrawer } from './components/TocDrawer';
import { Toolbar } from './components/Toolbar';
import { useCreateAnnotation, useDeleteAnnotation, useUpdateAnnotation } from './hooks/useAnnotationMutations';
import { useBook, useBookPage, usePageAnnotations, usePrefetchPage } from './hooks/useBookQueries';
import { useReaderShortcuts } from './hooks/useReaderShortcuts';
import { useReadingPosition } from './hooks/useReadingPosition';
import type { TextOffsets } from './lib/selection';
import { useReaderStore } from './readerStore';
import styles from './ReaderPage.module.css';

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
  const { tool, color, fontScale, tocOpen, activeAnnotationId, setActiveAnnotation, closeToc } = useReaderStore();
  const paperRef = useRef<HTMLElement>(null);
  const pageRef = { bookId, pageIndex };
  const create = useCreateAnnotation(pageRef);
  const update = useUpdateAnnotation(pageRef);
  const remove = useDeleteAnnotation(pageRef);
  const pageCount = book.data?.pageCount ?? pageIndex;

  const goTo = useCallback(
    (target: number) => {
      if (target < 1 || target > pageCount) return;
      setActiveAnnotation(null);
      navigate(`/books/${bookId}/pages/${target}`);
    },
    [bookId, pageCount, navigate, setActiveAnnotation],
  );

  useReaderShortcuts({ onNextPage: () => goTo(pageIndex + 1), onPreviousPage: () => goTo(pageIndex - 1) });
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
      <div className={`${styles.desk} ${tocOpen ? styles.withToc : ''}`}>
        <div className={styles.tools}>
          {tocOpen ? <TocDrawer book={book.data} currentPage={pageIndex} onNavigate={closeToc} /> : null}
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
