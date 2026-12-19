import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { BookCard } from './BookCard';
import { useRemoveFromShelf, useShelf } from './hooks';
import { ImportDialog } from './ImportDialog';
import styles from './LibraryPage.module.css';

export function LibraryPage() {
  const shelf = useShelf();
  const remove = useRemoveFromShelf();
  const [importing, setImporting] = useState(false);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>My shelf</h1>
        <Button variant="primary" onClick={() => setImporting(true)}>
          + Add a matn
        </Button>
      </header>
      {shelf.isPending && <Spinner />}
      {shelf.isError && <ErrorMessage error={shelf.error} />}
      {shelf.data?.length === 0 && (
        <EmptyState title="Your shelf is empty">
          <p>Import a matn from al-Maktaba al-Shamela, or paste one in, and start annotating it like a book.</p>
          <Button variant="primary" onClick={() => setImporting(true)}>
            Add your first matn
          </Button>
        </EmptyState>
      )}
      {shelf.data && shelf.data.length > 0 && (
        <section className={styles.grid} aria-label="Books on your shelf">
          {shelf.data.map((entry) => (
            <BookCard key={entry.book.id} entry={entry} onRemove={(bookId) => remove.mutate(bookId)} />
          ))}
        </section>
      )}
      <ImportDialog open={importing} onClose={() => setImporting(false)} />
    </main>
  );
}
