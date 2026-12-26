import type { ShelfEntryDto } from '@matn/contracts';
import { Link } from 'react-router';
import { Menu } from '../../shared/ui/Menu';
import { useMenuState } from '../../shared/ui/useMenuState';
import styles from './BookCard.module.css';
import drop from './dropTarget.module.css';
import { useShelfDraggable } from './shelfDnd';
import type { ShelfCommands } from './useShelfCommands';

interface BookCardProps {
  entry: ShelfEntryDto;
  /** Where this copy sits, shown when the shelf lists every book ("Fiqh › Hanbali"). */
  location?: string;
  commands: ShelfCommands;
}

/** One copy of a book on the shelf: open it, drag it into a folder, or use its ⋯ menu. */
export function BookCard({ entry, location, commands }: BookCardProps) {
  const { book, lastPageIndex, annotationCount } = entry;
  const progress = Math.round((lastPageIndex / book.pageCount) * 100);
  const menu = useMenuState();
  const draggable = useShelfDraggable({ kind: 'entry', entry }, 'card');
  const item = { kind: 'entry', entry } as const;

  return (
    <article
      ref={draggable.setNodeRef}
      className={`${styles.card} ${draggable.isDragging ? drop.dragging : ''}`}
      aria-label={book.title}
      onContextMenu={menu.openFromContextMenu}
      {...draggable.listeners}
    >
      {/* draggable={false}: the browser's own link dragging would fight the shelf's. */}
      <Link to={`/books/${book.id}/pages/${lastPageIndex}`} className={styles.cover} draggable={false}>
        <span className={styles.title} lang="ar">
          {book.title}
        </span>
        {book.authorName && (
          <span className={styles.author} lang="ar">
            {book.authorName}
          </span>
        )}
      </Link>
      {location && (
        <span className={styles.location} dir="auto">
          📁 {location}
        </span>
      )}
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
        <Link to={`/notes?bookId=${book.id}`} draggable={false}>
          Notes
        </Link>
        <Menu
          label={`Actions for ${book.title}`}
          state={menu}
          items={[
            { label: 'Move to…', onSelect: () => commands.moveTo(item) },
            { label: 'Copy to…', onSelect: () => commands.copyTo(item) },
            { label: 'Remove…', onSelect: () => commands.removeCopy(entry), danger: true },
          ]}
        />
      </div>
    </article>
  );
}
