import { ANNOTATION_COLORS, ANNOTATION_PALETTE, type AnnotationDto, type UpdateAnnotationInput } from '@matn/contracts';
import { useEffect, useRef, useState, type Ref } from 'react';
import { TagPicker } from '../../tags/TagPicker';
import { isPending } from '../hooks/useAnnotationMutations';
import styles from './NoteCard.module.css';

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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saving = isPending(annotation);

  // The server's copy changed (saved, or edited elsewhere): show it.
  if (annotation.body !== savedBody) {
    setSavedBody(annotation.body);
    setDraft(annotation.body ?? '');
  }
  useEffect(() => {
    if (active && !annotation.body) textareaRef.current?.focus();
  }, [active, annotation.body]);

  const save = () => {
    if (draft.trim() !== (annotation.body ?? '')) onChange({ body: draft.trim() || null });
  };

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
      <textarea
        ref={textareaRef}
        className={styles.body}
        aria-label="Note"
        placeholder="Write a note…"
        dir="auto"
        rows={Math.min(8, Math.max(2, draft.split('\n').length))}
        value={draft}
        disabled={saving}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
      />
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
            <button type="button" className={styles.delete} onClick={onDelete}>
              Delete
            </button>
          </div>
        </footer>
      )}
    </article>
  );
}
