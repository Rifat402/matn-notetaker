import type { BookDto, TocEntryDto } from '@matn/contracts';
import { Link } from 'react-router';
import { ErrorMessage, Spinner } from '../../../shared/ui/StatusMessage';
import { useToc } from '../hooks/useBookQueries';
import styles from './TocDrawer.module.css';

interface TocDrawerProps {
  book: BookDto;
  currentPage: number;
  onNavigate: () => void;
}

/** The book's contents (fihris). Shamela reveals it chapter by chapter, so it grows as you read. */
export function TocDrawer({ book, currentPage, onNavigate }: TocDrawerProps) {
  const toc = useToc(book.id);
  return (
    <nav className={`${styles.drawer} no-print`} aria-label="Table of contents">
      <h2>Contents</h2>
      {toc.isPending && <Spinner />}
      {toc.isError && <ErrorMessage error={toc.error} />}
      {toc.data?.length === 0 && <p className={styles.hint}>No chapter headings yet.</p>}
      {toc.data && <TocList entries={toc.data} bookId={book.id} currentPage={currentPage} onNavigate={onNavigate} />}
      {book.source === 'shamela' && (
        <p className={styles.hint}>More headings appear as you read further into the book.</p>
      )}
    </nav>
  );
}

function TocList({ entries, ...rest }: { entries: TocEntryDto[]; bookId: string; currentPage: number; onNavigate: () => void }) {
  return (
    <ul lang="ar" dir="rtl">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            to={`/books/${rest.bookId}/pages/${entry.pageIndex}`}
            aria-current={entry.pageIndex === rest.currentPage ? 'page' : undefined}
            onClick={rest.onNavigate}
          >
            {entry.title}
          </Link>
          {entry.children.length > 0 && <TocList entries={entry.children} {...rest} />}
        </li>
      ))}
    </ul>
  );
}
