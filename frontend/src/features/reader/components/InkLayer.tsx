import { ANNOTATION_PALETTE, INK_VIEWBOX, type AnnotationColor, type AnnotationDto } from '@matn/contracts';
import { useRef, useState, type PointerEvent } from 'react';
import { appendPoint, pointsToPath, toInkPoint, type InkPoint } from '../lib/ink';
import styles from './InkLayer.module.css';

interface InkLayerProps {
  strokes: readonly AnnotationDto[];
  mode: 'draw' | 'erase' | 'idle';
  color: AnnotationColor;
  onStroke: (inkPath: string) => void;
  onErase: (annotationId: string) => void;
}

/** A transparent sheet over the page for drawing with the pen, like pencil marks in a book. */
export function InkLayer({ strokes, mode, color, onStroke, onErase }: InkLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [points, setPoints] = useState<InkPoint[] | null>(null);

  const pointFrom = (event: PointerEvent) => toInkPoint(event.clientX, event.clientY, svgRef.current!.getBoundingClientRect());

  const start = (event: PointerEvent<SVGSVGElement>) => {
    if (mode !== 'draw') return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setPoints([pointFrom(event)]);
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (points) setPoints(appendPoint(points, pointFrom(event)));
  };

  const finish = () => {
    if (points) onStroke(pointsToPath(points));
    setPoints(null);
  };

  return (
    <svg
      ref={svgRef}
      className={`${styles.layer} ${styles[mode]}`}
      viewBox={`0 0 ${INK_VIEWBOX} ${INK_VIEWBOX}`}
      preserveAspectRatio="none"
      aria-label="Ink layer"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {strokes.map((stroke) => (
        <path
          key={stroke.id}
          d={stroke.inkPath!}
          stroke={ANNOTATION_PALETTE[stroke.color].ink}
          className={styles.stroke}
          data-testid="ink-stroke"
          onClick={mode === 'erase' ? () => onErase(stroke.id) : undefined}
        />
      ))}
      {points && <path d={pointsToPath(points)} stroke={ANNOTATION_PALETTE[color].ink} className={styles.stroke} />}
    </svg>
  );
}
