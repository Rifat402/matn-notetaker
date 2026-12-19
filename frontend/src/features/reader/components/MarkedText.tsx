import { segmentText, type AnnotationDto } from '@matn/contracts';
import { memo, useMemo } from 'react';
import { markAppearance } from '../lib/markAppearance';

interface MarkedTextProps {
  text: string;
  annotations: readonly AnnotationDto[];
  activeId: string | null;
}

/**
 * The page text with every highlight, underline and note drawn on it. Each
 * marked run carries the ids of its annotations in data-ids, which clicks and
 * the margin notes use to find it.
 */
export const MarkedText = memo(function MarkedText({ text, annotations, activeId }: MarkedTextProps) {
  const segments = useMemo(() => {
    const ranged = annotations.filter((a) => a.startOffset !== null && a.endOffset !== null);
    const byId = new Map(ranged.map((annotation) => [annotation.id, annotation]));
    return segmentText(
      text,
      ranged.map((a) => ({ id: a.id, startOffset: a.startOffset!, endOffset: a.endOffset! })),
    ).map((segment) => ({ ...segment, covering: segment.rangeIds.map((id) => byId.get(id)!) }));
  }, [text, annotations]);

  return (
    <>
      {segments.map((segment) => {
        if (segment.covering.length === 0) return <span key={segment.start}>{segment.text}</span>;
        const { className, style } = markAppearance(segment.covering);
        const active = activeId !== null && segment.rangeIds.includes(activeId);
        return (
          <span
            key={segment.start}
            className={active ? `${className} mark-active` : className}
            style={style}
            data-ids={segment.rangeIds.join(' ')}
          >
            {segment.text}
          </span>
        );
      })}
    </>
  );
});
