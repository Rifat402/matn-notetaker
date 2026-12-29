import { segmentText, type AnnotationDto, type TextMatch } from '@matn/contracts';
import { memo, useMemo, type ReactNode } from 'react';
import { markAppearance } from '../lib/markAppearance';

interface MarkedTextProps {
  text: string;
  annotations: readonly AnnotationDto[];
  activeId: string | null;
  /** Matches of the book search on this text, drawn over the marks. */
  found?: readonly TextMatch[];
  /** Which of `found` is being looked at. */
  activeFound?: number | null;
}

const FOUND_PREFIX = 'found:';

/**
 * The page text with every highlight, underline and note drawn on it. Each
 * marked run carries the ids of its annotations in data-ids, which clicks and
 * the margin notes use to find it. Search matches sit inside as <mark>s.
 */
export const MarkedText = memo(function MarkedText({ text, annotations, activeId, found = [], activeFound = null }: MarkedTextProps) {
  const segments = useMemo(() => {
    const ranged = annotations.filter((a) => a.startOffset !== null && a.endOffset !== null);
    const byId = new Map(ranged.map((annotation) => [annotation.id, annotation]));
    const ranges = [
      ...ranged.map((a) => ({ id: a.id, startOffset: a.startOffset!, endOffset: a.endOffset! })),
      ...found.map((match, index) => ({ id: `${FOUND_PREFIX}${index}`, startOffset: match.start, endOffset: match.end })),
    ];
    return segmentText(text, ranges).map((segment) => {
      const markIds = segment.rangeIds.filter((id) => !id.startsWith(FOUND_PREFIX));
      const foundId = segment.rangeIds.find((id) => id.startsWith(FOUND_PREFIX));
      return {
        ...segment,
        markIds,
        covering: markIds.map((id) => byId.get(id)!),
        foundIndex: foundId === undefined ? null : Number(foundId.slice(FOUND_PREFIX.length)),
      };
    });
  }, [text, annotations, found]);

  return (
    <>
      {segments.map((segment) => {
        const content = <FoundRun text={segment.text} index={segment.foundIndex} active={activeFound} />;
        if (segment.covering.length === 0) return <span key={segment.start}>{content}</span>;
        const { className, style } = markAppearance(segment.covering);
        const active = activeId !== null && segment.markIds.includes(activeId);
        return (
          <span
            key={segment.start}
            className={active ? `${className} mark-active` : className}
            style={style}
            data-ids={segment.markIds.join(' ')}
          >
            {content}
          </span>
        );
      })}
    </>
  );
});

/** A run of text, wrapped as a search match when it is part of one. */
function FoundRun({ text, index, active }: { text: string; index: number | null; active: number | null }): ReactNode {
  if (index === null) return text;
  const current = index === active;
  return (
    <mark className={current ? 'search-hit search-hit-active' : 'search-hit'} data-found-active={current || undefined}>
      {text}
    </mark>
  );
}

/** Plain text with the book search's matches marked, for the footnotes. */
export function FoundText({ text, found, activeFound }: { text: string; found: readonly TextMatch[]; activeFound: number | null }) {
  const segments = useMemo(
    () => segmentText(text, found.map((match, index) => ({ id: String(index), startOffset: match.start, endOffset: match.end }))),
    [text, found],
  );
  return (
    <>
      {segments.map((segment) => (
        <FoundRun key={segment.start} text={segment.text} index={segment.rangeIds.length ? Number(segment.rangeIds[0]) : null} active={activeFound} />
      ))}
    </>
  );
}
