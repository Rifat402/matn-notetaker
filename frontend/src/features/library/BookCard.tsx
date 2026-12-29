import type { ShelfEntryDto } from '@matn/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { Menu } from '../../shared/ui/Menu';
import { useMenuState } from '../../shared/ui/useMenuState';
import styles from './BookCard.module.css';
import drop from './dropTarget.module.css';
import { ExcerptDialog } from './ExcerptDialog';
import { useShelfDraggable } from './shelfDnd';
import type { ShelfCommands } from './useShelfCommands';

interface BookCardProps {
  entry: ShelfEntryDto;
  /** Where this copy sits, shown when the shelf lists every book ("Fiqh › Hanbali"). */
  location?: string;
  commands: ShelfCommands;
}

/**
 * One copy of a book on the shelf: open it, drag it into a folder, or use its
 * ⋯ menu. A notebook is a book of the student's own: it moves and copies the
 * same way, and opens in its editor instead of the reader.
 */
export function BookCard({ entry, location, commands }: BookCardProps) {
  const { book, lastPageIndex, annotationCount } = entry;
  const isNotebook = book.source === 'notebook';
  const progress = Math.round((lastPageIndex / book.pageCount) * 100);
  const menu = useMenuState();
  const draggable = useShelfDraggable({ kind: 'entry', entry }, 'card');
  const item = { kind: 'entry', entry } as const;
  const [makingExcerpt, setMakingExcerpt] = useState(false);

  return (
    <article
      ref={draggable.setNodeRef}
      className={`${styles.card} ${draggable.isDragging ? drop.dragging : ''}`}
      aria-label={book.title}
      onContextMenu={menu.openFromContextMenu}
      {...draggable.listeners}
    >
      {/* draggable={false}: the browser's own link dragging would fight the shelf's. */}
      <Link
        to={isNotebook ? `/notebooks/${book.id}` : `/books/${book.id}/pages/${lastPageIndex}`}
        className={`${styles.cover} ${isNotebook ? styles.notebook : ''}`}
        draggable={false}
      >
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
      {isNotebook ? (
        <div className={styles.meta}>
          <span>📓 Notebook</span>
        </div>
      ) : (
        <>
          <div className={styles.meta}>
            <span>
              Page {lastPageIndex} of {book.pageCount}
            </span>
            <span>{annotationCount === 1 ? '1 note' : `${annotationCount} notes`}</span>
          </div>
          <div className={styles.progress} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
            <span style={{ width: `${progress}%` }} />
          </div>
        </>
      )}
      <div className={styles.actions}>
        {!isNotebook && (
          <Link to={`/notes?bookId=${book.id}`} draggable={false}>
            Notes
          </Link>
        )}
        <Menu
          label={`Actions for ${book.title}`}
          state={menu}
          items={[
            { label: 'Move to…', onSelect: () => commands.moveTo(item) },
            { label: 'Copy to…', onSelect: () => commands.copyTo(item) },
            ...(isNotebook ? [] : [{ label: 'Make a book from pages…', onSelect: () => setMakingExcerpt(true) }]),
            { label: 'Remove…', onSelect: () => commands.removeCopy(entry), danger: true },
          ]}
        />
      </div>
      {!isNotebook && (
        <ExcerptDialog open={makingExcerpt} onClose={() => setMakingExcerpt(false)} source={book} folderId={entry.folderId} />
      )}
    </article>
  );
}
