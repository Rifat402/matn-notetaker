import type { ShelfEntryDto } from '@matn/contracts';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import styles from './BookCard.module.css';

interface BookCardProps {
  entry: ShelfEntryDto;
  onRemove: (bookId: string) => void;
}

export function BookCard({ entry, onRemove }: BookCardProps) {
  const { book, lastPageIndex, annotationCount } = entry;
  const progress = Math.round((lastPageIndex / book.pageCount) * 100);
  return (
    <article className={styles.card} aria-label={book.title}>
      <Link to={`/books/${book.id}/pages/${lastPageIndex}`} className={styles.cover}>
        <span className={styles.title} lang="ar">
          {book.title}
        </span>
        {book.authorName && (
          <span className={styles.author} lang="ar">
            {book.authorName}
          </span>
        )}
      </Link>
      <div className={styles.meta}>
        <span>
          Page {lastPageIndex} of {book.pageCount}
        </span>
        <span>{annotationCount === 1 ? '1 note' : `${annotationCount} notes`}</span>
      </div>
      <div className={styles.progress} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
        <span style={{ width: `${progress}%` }} />
      </div>
      <div className={styles.actions}>
        <Link to={`/notes?bookId=${book.id}`}>Notes</Link>
        <Button variant="ghost" className={styles.remove} onClick={() => onRemove(book.id)} aria-label={`Remove ${book.title} from shelf`}>
          Remove
        </Button>
      </div>
    </article>
  );
}
