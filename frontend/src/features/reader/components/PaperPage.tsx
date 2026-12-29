import type { AnnotationColor, AnnotationDto, BookPageDto, RangedAnnotationKind, TextMatch } from '@matn/contracts';
import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import type { ReaderTool } from '../readerStore';
import { getSelectionOffsets, type TextOffsets } from '../lib/selection';
import { InkLayer } from './InkLayer';
import { FoundText, MarkedText } from './MarkedText';
import { SelectionMenu } from './SelectionMenu';
import styles from './PaperPage.module.css';

interface PaperPageProps {
  page: BookPageDto;
  annotations: readonly AnnotationDto[];
  tool: ReaderTool;
  color: AnnotationColor;
  fontScale: number;
  activeId: string | null;
  paperRef: RefObject<HTMLElement | null>;
  /** The book search's matches on this page, when a search is open. */
  found?: PageFinds;
  onMark: (kind: RangedAnnotationKind, offsets: TextOffsets) => void;
  onStroke: (inkPath: string) => void;
  onSelectAnnotation: (id: string | null) => void;
  onErase: (id: string) => void;
}

const MARKING_TOOLS: Partial<Record<ReaderTool, RangedAnnotationKind>> = {
  highlight: 'highlight',
  underline: 'underline',
  note: 'note',
};

/** Where the book search matched on one page, and which match is being looked at. */
export interface PageFinds {
  body: TextMatch[];
  footnotes: TextMatch[];
  active: { part: 'body' | 'footnotes'; ordinal: number } | null;
}

interface PendingSelection {
  offsets: TextOffsets;
  rect: DOMRect;
}

/** One sheet of the book: the matn, its footnotes, and everything written on it. */
export function PaperPage(props: PaperPageProps) {
  const { page, annotations, tool, color, fontScale, activeId, paperRef } = props;
  const textRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<PendingSelection | null>(null);
  const ranged = annotations.filter((a) => a.kind !== 'ink');
  const strokes = annotations.filter((a) => a.kind === 'ink');
  const { found } = props;
  const activeKey = found?.active ? `${page.pageIndex}:${found.active.part}:${found.active.ordinal}` : null;

  // Bring the match being looked at into view, once it is drawn.
  useEffect(() => {
    if (activeKey === null) return;
    paperRef.current?.querySelector('[data-found-active]')?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [activeKey, paperRef]);

  const readSelection = (): PendingSelection | null => {
    const domSelection = window.getSelection();
    if (!domSelection || domSelection.rangeCount === 0 || !textRef.current) return null;
    const range = domSelection.getRangeAt(0);
    const offsets = getSelectionOffsets(textRef.current, range);
    return offsets ? { offsets, rect: range.getBoundingClientRect() } : null;
  };

  const handleMouseUp = () => {
    const pending = readSelection();
    const kind = MARKING_TOOLS[tool];
    if (pending && kind) {
      props.onMark(kind, pending.offsets);
      window.getSelection()?.removeAllRanges();
      return;
    }
    setSelection(tool === 'select' ? pending : null);
  };

  const handleClick = (event: MouseEvent) => {
    const ids = (event.target as HTMLElement).closest('[data-ids]')?.getAttribute('data-ids')?.split(' ');
    if (!ids || window.getSelection()?.toString()) return;
    const topmost = ids.at(-1)!;
    if (tool === 'eraser') props.onErase(topmost);
    else props.onSelectAnnotation(topmost);
  };

  const choose = (kind: RangedAnnotationKind) => {
    if (selection) props.onMark(kind, selection.offsets);
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  return (
    <article
      ref={paperRef as RefObject<HTMLElement>}
      className={`${styles.paper} ${styles[`tool-${tool}`] ?? ''}`}
      style={{ '--font-scale': fontScale } as React.CSSProperties}
      aria-label="Book page"
    >
      <header className={styles.runningHead}>
        {page.volume && <span>ج{page.volume}</span>}
        {page.printedPage && <span>ص{page.printedPage}</span>}
      </header>
      <div
        ref={textRef}
        className={styles.matn}
        lang="ar"
        dir="rtl"
        data-testid="matn"
        onMouseUp={handleMouseUp}
        onClick={handleClick}
      >
        <MarkedText
          text={page.body}
          annotations={ranged}
          activeId={activeId}
          found={found?.body}
          activeFound={found?.active?.part === 'body' ? found.active.ordinal : null}
        />
      </div>
      {page.footnotes && (
        <footer className={styles.hamesh} lang="ar" dir="rtl">
          {found ? (
            <FoundText text={page.footnotes} found={found.footnotes} activeFound={found.active?.part === 'footnotes' ? found.active.ordinal : null} />
          ) : (
            page.footnotes
          )}
        </footer>
      )}
      <div className={styles.folio}>{page.pageIndex}</div>
      <InkLayer
        strokes={strokes}
        mode={tool === 'pen' ? 'draw' : tool === 'eraser' ? 'erase' : 'idle'}
        color={color}
        onStroke={props.onStroke}
        onErase={props.onErase}
      />
      {selection && <SelectionMenu anchor={selection.rect} onChoose={choose} />}
    </article>
  );
}
