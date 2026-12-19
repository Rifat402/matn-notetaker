import { INK_VIEWBOX, inkPathSchema } from '@matn/contracts';
import { appendPoint, pointsToPath, toInkPoint } from './ink';

describe('toInkPoint', () => {
  const box = { left: 100, top: 50, width: 500, height: 1000 } as DOMRect;

  it('maps the pointer into the page coordinate space', () => {
    expect(toInkPoint(350, 550, box)).toEqual({ x: INK_VIEWBOX / 2, y: INK_VIEWBOX / 2 });
  });

  it('clamps points outside the page', () => {
    expect(toInkPoint(0, 5000, box)).toEqual({ x: 0, y: INK_VIEWBOX });
  });
});

describe('appendPoint', () => {
  it('skips points too close to the last one', () => {
    expect(appendPoint([{ x: 0, y: 0 }], { x: 1, y: 1 })).toHaveLength(1);
    expect(appendPoint([{ x: 0, y: 0 }], { x: 5, y: 0 })).toHaveLength(2);
  });
});

describe('pointsToPath', () => {
  it('draws a dot for a single tap', () => {
    expect(pointsToPath([{ x: 1.26, y: 2 }])).toBe('M1.3 2 L1.3 2');
  });

  it('smooths a stroke with quadratic curves through midpoints', () => {
    const path = pointsToPath([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
    ]);
    expect(path).toBe('M0 0 Q10 10 15 5 L20 0');
  });

  it('produces paths the API accepts', () => {
    const path = pointsToPath([
      { x: 0, y: 0 },
      { x: 10.55, y: 999.99 },
      { x: 20, y: 0 },
      { x: 30, y: 30 },
    ]);
    expect(inkPathSchema.safeParse(path).success).toBe(true);
  });
});
