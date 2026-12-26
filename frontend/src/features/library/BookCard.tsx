import type { ShelfEntryDto } from '@matn/contracts';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import styles from './BookCard.module.css';

interface BookCardProps {
  entry: ShelfEntryDto;
  /** Every folder in outline order, named by its path ("Fiqh › Hanbali"). */
  folderOptions: Array<{ id: string; label: string }>;
  /** Where this book already sits on the shelf, by folder id ('' for no folder): each place holds it once. */
  occupied: ReadonlySet<string>;
  onRemove: (entryId: string) => void;
  onMove: (entryId: string, folderId: string | null) => void;
  onAddCopy: (bookId: string, folderId: string | null) => void;
}

const NO_FOLDER = '';

/** One copy of a book on the shelf: the same book may sit in several folders. */
export function BookCard({ entry, folderOptions, occupied, onRemove, onMove, onAddCopy }: BookCardProps) {
  const { book, lastPageIndex, annotationCount } = entry;
  const progress = Math.round((lastPageIndex / book.pageCount) * 100);
  const here = entry.folderId ?? NO_FOLDER;
  const places = [{ id: NO_FOLDER, label: 'No folder' }, ...folderOptions];
  const free = places.filter((place) => !occupied.has(place.id));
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
      {folderOptions.length > 0 && (
        <>
          <select
            className={styles.folder}
            aria-label={`Folder for ${book.title}`}
            value={here}
            onChange={(event) => onMove(entry.id, event.target.value || null)}
          >
            {places.map((place) => (
              <option key={place.id} value={place.id} disabled={place.id !== here && occupied.has(place.id)}>
                {place.label}
              </option>
            ))}
          </select>
          {free.length > 0 && (
            <select
              className={styles.folder}
              aria-label={`Also add ${book.title} to`}
              value=""
              onChange={(event) => onAddCopy(book.id, event.target.value === NO_FOLDER ? null : event.target.value)}
            >
              <option value="" disabled hidden>
                Also add to…
              </option>
              {free.map((place) => (
                <option key={place.id || 'none'} value={place.id}>
                  {place.label}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      <div className={styles.actions}>
        <Link to={`/notes?bookId=${book.id}`}>Notes</Link>
        <Button variant="ghost" className={styles.remove} onClick={() => onRemove(entry.id)} aria-label={`Remove ${book.title} from shelf`}>
          Remove
        </Button>
      </div>
    </article>
  );
}
