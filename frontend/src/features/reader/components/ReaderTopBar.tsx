import type { BookDto } from '@matn/contracts';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../../shared/lib/errorMessage';
import { Button } from '../../../shared/ui/Button';
import { useExportPage } from '../hooks/useExportPage';
import { useReaderStore } from '../readerStore';
import styles from './ReaderTopBar.module.css';

interface ReaderTopBarProps {
  book: BookDto;
  pageIndex: number;
  onGoTo: (pageIndex: number) => void;
}

export function ReaderTopBar({ book, pageIndex, onGoTo }: ReaderTopBarProps) {
  const togglePanel = useReaderStore((state) => state.togglePanel);
  const panel = useReaderStore((state) => state.panel);
  const exportPage = useExportPage();
  return (
    <header className={`${styles.bar} no-print`}>
      <div className={styles.start}>
        <Link to="/" className={styles.back}>
          ← Shelf
        </Link>
        <Button variant="ghost" aria-pressed={panel === 'contents'} onClick={() => togglePanel('contents')}>
          ☰ Contents
        </Button>
        <Button
          variant="ghost"
          aria-pressed={panel === 'search'}
          title="Search this book (Ctrl+F)"
          onClick={() => togglePanel('search')}
        >
          ⌕ Search
        </Button>
      </div>
      <h1 className={styles.title} lang="ar">
        {book.title}
      </h1>
      <nav className={styles.pager} aria-label="Pages">
        <Button variant="ghost" aria-label="Previous page" disabled={pageIndex <= 1} onClick={() => onGoTo(pageIndex - 1)}>
          ←
        </Button>
        <PageInput key={pageIndex} pageIndex={pageIndex} pageCount={book.pageCount} onGoTo={onGoTo} />
        <Button variant="ghost" aria-label="Next page" disabled={pageIndex >= book.pageCount} onClick={() => onGoTo(pageIndex + 1)}>
          →
        </Button>
        <Link to={`/notes?bookId=${book.id}`} className={styles.notes}>
          Notes
        </Link>
        <Button
          variant="ghost"
          aria-label="Open this page as PDF"
          title="Open this page as a PDF in a new tab, with its marks and margin notes"
          busy={exportPage.isPending}
          onClick={() => exportPage.run({ bookId: book.id, pageIndex })}
        >
          PDF ↗
        </Button>
        {exportPage.isError && (
          <span role="alert" className={styles.exportError}>
            {errorMessage(exportPage.error)}
          </span>
        )}
      </nav>
    </header>
  );
}

/** Keyed by page, so it starts fresh with the current page number after every turn. */
function PageInput({ pageIndex, pageCount, onGoTo }: { pageIndex: number; pageCount: number; onGoTo: (page: number) => void }) {
  const [draft, setDraft] = useState(String(pageIndex));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const target = Number(draft);
    if (Number.isInteger(target) && target >= 1 && target <= pageCount) onGoTo(target);
    else setDraft(String(pageIndex));
  };

  return (
    <form onSubmit={submit} className={styles.goto}>
      <label htmlFor="page-input" className="visually-hidden">
        Page number
      </label>
      <input id="page-input" inputMode="numeric" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <span>/ {pageCount}</span>
    </form>
  );
}
