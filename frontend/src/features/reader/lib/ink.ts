import { INK_VIEWBOX } from '@matn/contracts';

export interface InkPoint {
  x: number;
  y: number;
}

const MIN_POINT_DISTANCE = 2;

/** A pointer position as page-relative coordinates in 0..INK_VIEWBOX, so strokes scale with the page. */
export function toInkPoint(clientX: number, clientY: number, box: DOMRect): InkPoint {
  const scale = (value: number, size: number) => clamp((value / size) * INK_VIEWBOX, 0, INK_VIEWBOX);
  return { x: scale(clientX - box.left, box.width), y: scale(clientY - box.top, box.height) };
}

/** Keeps a point only once the pen has moved far enough, which keeps stored paths small. */
export function appendPoint(points: readonly InkPoint[], point: InkPoint): InkPoint[] {
  const last = points.at(-1);
  if (last && Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE) return [...points];
  return [...points, point];
}

/** A smooth SVG path through the points: quadratic curves via the midpoints between them. */
export function pointsToPath(points: readonly InkPoint[]): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  if (rest.length === 0) return `M${fmt(first)} L${fmt(first)}`;
  const curves = rest.slice(0, -1).map((point, index) => {
    const next = rest[index + 1];
    return `Q${fmt(point)} ${fmt({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 })}`;
  });
  return [`M${fmt(first)}`, ...curves, `L${fmt(rest.at(-1)!)}`].join(' ');
}

function fmt({ x, y }: InkPoint): string {
  return `${round(x)} ${round(y)}`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
