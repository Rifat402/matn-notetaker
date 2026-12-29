import { ANNOTATION_COLORS, ANNOTATION_PALETTE, type AnnotationDto, type UpdateAnnotationInput } from '@matn/contracts';
import { useState, type Ref } from 'react';
import { FormattedText } from '../../../shared/ui/FormattedText';
import { ReviseToggle } from '../../review/ReviseToggle';
import { TagPicker } from '../../tags/TagPicker';
import { isPending } from '../hooks/useAnnotationMutations';
import styles from './NoteCard.module.css';
import { NoteEditor } from './NoteEditor';

const QUOTE_PREVIEW_LENGTH = 70;

interface NoteCardProps {
  annotation: AnnotationDto;
  quote: string | null;
  active: boolean;
  top: number;
  onActivate: () => void;
  onChange: (changes: UpdateAnnotationInput) => void;
  onDelete: () => void;
  ref?: Ref<HTMLElement>;
}

/** A note written in the margin beside the passage it explains. */
export function NoteCard({ annotation, quote, active, top, onActivate, onChange, onDelete, ref }: NoteCardProps) {
  const [draft, setDraft] = useState(annotation.body ?? '');
  const [savedBody, setSavedBody] = useState(annotation.body);
  /** Written notes show their formatting; the editor opens when the student clicks into one. */
  const [editing, setEditing] = useState(false);
  const saving = isPending(annotation);

  // The server's copy changed (saved, or edited elsewhere): show it.
  if (annotation.body !== savedBody) {
    setSavedBody(annotation.body);
    setDraft(annotation.body ?? '');
  }

  const save = () => {
    setEditing(false);
    if (draft.trim() !== (annotation.body ?? '')) onChange({ body: draft.trim() || null });
  };
  // Keyed on the saved text, not the draft: a new note stays in the editor while its first words are typed.
  const showEditor = editing || !annotation.body;

  return (
    <article
      ref={ref}
      className={`${styles.card} ${active ? styles.active : ''}`}
      style={{ top, borderInlineStartColor: ANNOTATION_PALETTE[annotation.color].ink }}
      onClick={onActivate}
      aria-label="Margin note"
      data-annotation-id={annotation.id}
    >
      {quote && (
        <p className={styles.quote} lang="ar" dir="rtl">
          {quote.length > QUOTE_PREVIEW_LENGTH ? `${quote.slice(0, QUOTE_PREVIEW_LENGTH)}…` : quote}
        </p>
      )}
      {showEditor ? (
        <NoteEditor
          value={draft}
          onChange={setDraft}
          onDone={save}
          disabled={saving}
          place={{ bookId: annotation.bookId, pageIndex: annotation.pageIndex }}
          // A new note, or one the student just clicked into, is ready for typing.
          autoFocus={editing || (active && !annotation.body)}
        />
      ) : (
        <div
          className={styles.text}
          // Named by its own text, so screen readers read the note; the title says what a click does.
          role="button"
          tabIndex={0}
          title="Edit note"
          dir="auto"
          // Tabbing onto a link inside the note follows the link rather than opening the editor.
          onFocus={(event) => event.target === event.currentTarget && setEditing(true)}
          onClick={() => setEditing(true)}
        >
          <FormattedText text={draft} />
        </div>
      )}
      {active && !saving && (
        <footer className={styles.footer}>
          <TagPicker selected={annotation.tags} onChange={(tagIds) => onChange({ tagIds })} />
          <div className={styles.row}>
            <div className={styles.colors} role="radiogroup" aria-label="Ink colour">
              {ANNOTATION_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={annotation.color === color}
                  aria-label={color}
                  className={styles.swatch}
                  style={{ background: ANNOTATION_PALETTE[color].ink }}
                  onClick={() => onChange({ color })}
                />
              ))}
            </div>
            <ReviseToggle annotation={annotation} />
            <button type="button" className={styles.delete} onClick={onDelete}>
              Delete
            </button>
          </div>
        </footer>
      )}
    </article>
  );
}
