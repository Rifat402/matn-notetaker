import { useState } from 'react';
import { Link } from 'react-router';
import { useDialogs } from '../../shared/ui/dialogs/dialogsContext';
import { Button } from '../../shared/ui/Button';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useShelf } from '../library/hooks';
import { TagManager } from '../tags/TagManager';
import { useAddReviewCards } from '../review/hooks';
import { useTags } from '../tags/hooks';
import { ExportDialog } from './ExportDialog';
import { useNotesIndex } from './hooks';
import { NoteListItem } from './NoteListItem';
import { NotesFiltersBar } from './NotesFiltersBar';
import { useNotesFilters } from './useNotesFilters';
import type { NotesFilters } from '../../shared/api/queryKeys';
import styles from './NotesPage.module.css';

/** The index of everything written in every book: search it, filter it, print or export it. */
export function NotesPage() {
  const { filters, setFilter } = useNotesFilters();
  const notes = useNotesIndex(filters);
  const shelf = useShelf();
  const tags = useTags();
  const [exporting, setExporting] = useState(false);
  const revise = useReviseMatching(filters);
  const items = notes.data?.pages.flatMap((page) => page.items) ?? [];
  // Notebooks hold no marks, so filtering the index by one would always come up empty.
  const books = (shelf.data ?? []).filter((entry) => entry.book.source !== 'notebook');
  const bookTitle = shelf.data?.find((entry) => entry.book.id === filters.bookId)?.book.title;
  const tagName = tags.data?.find((tag) => tag.id === filters.tagId)?.name;
  const scopeLabel = [bookTitle ?? 'All books', tagName && `tag “${tagName}”`].filter(Boolean).join(', ');

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Notes index</h1>
          <p className={styles.scope}>{scopeLabel}</p>
        </div>
        <div className={`${styles.actions} no-print`}>
          <Button
            busy={revise.isPending}
            disabled={filters.kind === 'ink' || (notes.isSuccess && items.length === 0)}
            title="Make revision cards of every highlight, underline and note these filters find"
            onClick={() => void revise.run(scopeLabel)}
          >
            Revise these
          </Button>
          <Button onClick={() => window.print()}>Print</Button>
          <Button variant="primary" onClick={() => setExporting(true)}>
            Export PDF
          </Button>
        </div>
      </header>
      {revise.result && (
        <p className={`${styles.reviseResult} no-print`} role="status">
          {revise.result.added === 0
            ? 'All of these are revision cards already.'
            : `Made ${revise.result.added} new revision ${revise.result.added === 1 ? 'card' : 'cards'}${revise.result.alreadyCards ? ` (${revise.result.alreadyCards} already were)` : ''}.`}{' '}
          <Link to="/review">Start reviewing</Link>
        </p>
      )}
      {revise.isError && <ErrorMessage error={revise.error} />}
      <div className={styles.layout}>
        <aside className={`${styles.sidebar} no-print`} aria-label="Tags">
          <h2>Tags</h2>
          <TagManager activeTagId={filters.tagId} onSelect={(tagId) => setFilter('tagId', tagId)} />
        </aside>
        <section aria-label="Notes">
          <NotesFiltersBar filters={filters} books={books} onChange={setFilter} />
          {notes.isPending && <Spinner />}
          {notes.isError && <ErrorMessage error={notes.error} />}
          {notes.isSuccess && items.length === 0 && (
            <EmptyState title="No notes found">
              <p>Highlight, underline or write in the margin of a matn and it will be indexed here.</p>
            </EmptyState>
          )}
          <ol className={styles.list}>
            {items.map((note) => (
              <NoteListItem key={note.id} note={note} />
            ))}
          </ol>
          {notes.hasNextPage && (
            <Button className="no-print" busy={notes.isFetchingNextPage} onClick={() => void notes.fetchNextPage()}>
              Load more
            </Button>
          )}
        </section>
      </div>
      <ExportDialog
        open={exporting}
        onClose={() => setExporting(false)}
        bookId={filters.bookId}
        tagId={filters.tagId}
        scopeLabel={scopeLabel}
      />
    </main>
  );
}

/** "Revise these": every highlight, underline and note the filters find becomes a revision card, after asking. */
function useReviseMatching(filters: NotesFilters) {
  const dialogs = useDialogs();
  const add = useAddReviewCards();
  const run = async (scopeLabel: string) => {
    const sure = await dialogs.confirm({
      title: 'Make revision cards?',
      message: `Every highlight, underline and note in ${scopeLabel}${filters.q ? ` matching “${filters.q}”` : ''} becomes a card on the Review page. Drawings are left out, and passages that are cards already stay as they are.`,
      confirmLabel: 'Make cards',
    });
    if (!sure) return;
    const { q, bookId, tagId, kind } = filters;
    add.mutate({ filter: { q, bookId, tagId, kind: kind === 'ink' ? undefined : kind } });
  };
  return { run, isPending: add.isPending, isError: add.isError, error: add.error, result: add.data };
}
