import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useShelf } from '../library/hooks';
import { TagManager } from '../tags/TagManager';
import { useTags } from '../tags/hooks';
import { ExportDialog } from './ExportDialog';
import { useNotesIndex } from './hooks';
import { NoteListItem } from './NoteListItem';
import { NotesFiltersBar } from './NotesFiltersBar';
import { useNotesFilters } from './useNotesFilters';
import styles from './NotesPage.module.css';

/** The index of everything written in every book: search it, filter it, print or export it. */
export function NotesPage() {
  const { filters, setFilter } = useNotesFilters();
  const notes = useNotesIndex(filters);
  const shelf = useShelf();
  const tags = useTags();
  const [exporting, setExporting] = useState(false);
  const items = notes.data?.pages.flatMap((page) => page.items) ?? [];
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
          <Button onClick={() => window.print()}>Print</Button>
          <Button variant="primary" onClick={() => setExporting(true)}>
            Export PDF
          </Button>
        </div>
      </header>
      <div className={styles.layout}>
        <aside className={`${styles.sidebar} no-print`} aria-label="Tags">
          <h2>Tags</h2>
          <TagManager activeTagId={filters.tagId} onSelect={(tagId) => setFilter('tagId', tagId)} />
        </aside>
        <section aria-label="Notes">
          <NotesFiltersBar filters={filters} books={shelf.data ?? []} onChange={setFilter} />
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
