import { ANNOTATION_PALETTE, type AnnotationIndexItemDto } from '@matn/contracts';
import { Link } from 'react-router';
import { FormattedText } from '../../shared/ui/FormattedText';
import styles from './NoteListItem.module.css';

const KIND_LABELS: Record<AnnotationIndexItemDto['kind'], string> = {
  highlight: 'Highlight',
  underline: 'Underline',
  note: 'Note',
  ink: 'Drawing',
};

export function NoteListItem({ note }: { note: AnnotationIndexItemDto }) {
  const where = [note.volume && `ج${note.volume}`, note.printedPage && `ص${note.printedPage}`].filter(Boolean).join(' ');
  return (
    <li className={styles.item} style={{ borderInlineStartColor: ANNOTATION_PALETTE[note.color].ink }}>
      <header className={styles.header}>
        <Link to={`/books/${note.bookId}/pages/${note.pageIndex}`} className={styles.source}>
          <span lang="ar">{note.bookTitle}</span> · page {note.pageIndex}
          {where && <span lang="ar"> ({where})</span>}
        </Link>
        <span className={styles.kind}>
          {note.inReview && <span className={styles.revising}>Revising · </span>}
          {KIND_LABELS[note.kind]}
        </span>
      </header>
      {note.quote && (
        <blockquote className={styles.quote} lang="ar" dir="rtl" style={{ background: note.kind === 'highlight' ? ANNOTATION_PALETTE[note.color].wash : undefined }}>
          {note.quote}
        </blockquote>
      )}
      {note.body && (
        <p className={styles.body} dir="auto">
          <FormattedText text={note.body} />
        </p>
      )}
      {note.tags.length > 0 && (
        <ul className={styles.tags} aria-label="Tags">
          {note.tags.map((tag) => (
            <li key={tag.id} dir="auto">
              {tag.name}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
