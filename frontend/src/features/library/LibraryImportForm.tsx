import type { ShamelaLibraryBookDto } from '@matn/contracts';
import { useState } from 'react';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useImportFromShamela, useShamelaLibrary } from './hooks';
import styles from './LibraryImportForm.module.css';
import { useOpenBook } from './useOpenBook';

const SEARCH_DELAY_MS = 250;

/** Search the books downloaded in the local Shamela program and add one to the shelf. */
export function LibraryImportForm({ folderId, onDone }: { folderId: string | null; onDone: () => void }) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DELAY_MS);
  const results = useShamelaLibrary(debouncedQuery, true);
  const importBook = useImportFromShamela();
  const openBook = useOpenBook(onDone);

  const add = (book: ShamelaLibraryBookDto) =>
    importBook.mutate({ reference: String(book.shamelaBookId), folderId }, { onSuccess: openBook });

  return (
    <div>
      <Field
        label="Search your downloaded books"
        htmlFor="library-search"
        hint="Title or author; harakat and hamza forms don't matter. Download more books in the Shamela program."
      >
        <input
          id="library-search"
          type="search"
          dir="auto"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="الآجرومية، ابن مالك…"
        />
      </Field>
      {importBook.isError && <ErrorMessage error={importBook.error} />}
      <LibraryResults
        status={results.status}
        error={results.error}
        books={results.data?.items ?? []}
        importingId={importBook.isPending ? importBook.variables.reference : undefined}
        onAdd={add}
      />
    </div>
  );
}

interface LibraryResultsProps {
  status: 'pending' | 'error' | 'success';
  error: Error | null;
  books: ShamelaLibraryBookDto[];
  importingId: string | undefined;
  onAdd: (book: ShamelaLibraryBookDto) => void;
}

function LibraryResults({ status, error, books, importingId, onAdd }: LibraryResultsProps) {
  if (status === 'pending') return <Spinner label="Searching your library" />;
  if (status === 'error') return <ErrorMessage error={error} />;
  if (books.length === 0) return <EmptyState title="No downloaded book matches" />;
  return (
    <ul className={styles.results} aria-label="Downloaded books">
      {books.map((book) => (
        <li key={book.shamelaBookId} className={styles.result}>
          <div className={styles.details} lang="ar" dir="rtl">
            <span className={styles.title}>{book.title}</span>
            {book.author && <span className={styles.author}>{book.author}</span>}
          </div>
          <Button
            variant="primary"
            busy={importingId === String(book.shamelaBookId)}
            disabled={importingId !== undefined}
            onClick={() => onAdd(book)}
            aria-label={`Add ${book.title}`}
          >
            Add
          </Button>
        </li>
      ))}
    </ul>
  );
}
