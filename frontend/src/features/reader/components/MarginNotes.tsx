import type { AnnotationDto, UpdateAnnotationInput } from '@matn/contracts';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { stackMarginNotes } from '../lib/marginLayout';
import { NoteCard } from './NoteCard';
import styles from './MarginNotes.module.css';

interface MarginNotesProps {
  notes: readonly AnnotationDto[];
  pageText: string;
  paperRef: RefObject<HTMLElement | null>;
  activeId: string | null;
  layoutKey: string;
  onActivate: (id: string) => void;
  onChange: (id: string, changes: UpdateAnnotationInput) => void;
  onDelete: (id: string) => void;
}

/** Positions each note level with its passage on the page, stacking them where they crowd. */
export function MarginNotes({ notes, pageText, paperRef, activeId, layoutKey, onActivate, onChange, onDelete }: MarginNotesProps) {
  const cards = useRef(new Map<string, HTMLElement>());
  const [tops, setTops] = useState<Map<string, number>>(new Map());

  useLayoutEffect(() => {
    const measure = () => {
      const paper = paperRef.current;
      if (!paper) return;
      const paperTop = paper.getBoundingClientRect().top;
      const items = notes.map((note) => ({
        id: note.id,
        desiredTop: anchorTop(paper, note.id, paperTop),
        height: cards.current.get(note.id)?.offsetHeight ?? 60,
      }));
      setTops(stackMarginNotes(items));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [notes, paperRef, layoutKey, activeId]);

  return (
    <aside className={styles.margin} aria-label="Margin notes">
      {notes.map((note) => (
        <NoteCard
          key={note.id}
          ref={(element) => {
            if (element) cards.current.set(note.id, element);
            else cards.current.delete(note.id);
          }}
          annotation={note}
          quote={note.startOffset === null ? null : pageText.slice(note.startOffset, note.endOffset ?? undefined)}
          active={note.id === activeId}
          top={tops.get(note.id) ?? 0}
          onActivate={() => onActivate(note.id)}
          onChange={(changes) => onChange(note.id, changes)}
          onDelete={() => onDelete(note.id)}
        />
      ))}
    </aside>
  );
}

function anchorTop(paper: HTMLElement, annotationId: string, paperTop: number): number {
  const anchor = paper.querySelector(`[data-ids~="${CSS.escape(annotationId)}"]`);
  return anchor ? anchor.getBoundingClientRect().top - paperTop : 0;
}
