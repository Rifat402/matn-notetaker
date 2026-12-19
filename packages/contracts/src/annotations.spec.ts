import { createAnnotationSchema, updateAnnotationSchema } from './annotations.js';

describe('createAnnotationSchema', () => {
  it('accepts a ranged highlight', () => {
    const result = createAnnotationSchema.safeParse({
      kind: 'highlight',
      color: 'yellow',
      startOffset: 0,
      endOffset: 5,
    });
    expect(result.success).toBe(true);
  });

  it('rejects a range that ends before it starts', () => {
    const result = createAnnotationSchema.safeParse({
      kind: 'note',
      color: 'blue',
      startOffset: 5,
      endOffset: 5,
    });
    expect(result.success).toBe(false);
  });

  it('accepts an ink stroke with an SVG path', () => {
    const result = createAnnotationSchema.safeParse({
      kind: 'ink',
      color: 'red',
      inkPath: 'M10 10 L20.5 30 Q40 40 50 50',
    });
    expect(result.success).toBe(true);
  });

  it('rejects ink paths with script or unknown commands', () => {
    const result = createAnnotationSchema.safeParse({
      kind: 'ink',
      color: 'red',
      inkPath: 'M10 10 Z"><script>',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown colours', () => {
    const result = createAnnotationSchema.safeParse({
      kind: 'highlight',
      color: 'purple',
      startOffset: 0,
      endOffset: 1,
    });
    expect(result.success).toBe(false);
  });
});

describe('updateAnnotationSchema', () => {
  it('rejects an empty update', () => {
    expect(updateAnnotationSchema.safeParse({}).success).toBe(false);
  });

  it('allows clearing the note body', () => {
    expect(updateAnnotationSchema.safeParse({ body: null }).success).toBe(true);
  });
});
