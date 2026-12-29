import { ANNOTATION_PALETTE, type AnnotationDto } from '@matn/contracts';
import { markAppearance } from './markAppearance';

const annotation = (kind: AnnotationDto['kind'], color: AnnotationDto['color']): AnnotationDto => ({
  id: `${kind}-${color}`,
  bookId: 'b',
  pageIndex: 1,
  kind,
  color,
  startOffset: 0,
  endOffset: 1,
  body: null,
  inkPath: null,
  tags: [],
  inReview: false,
  createdAt: '',
  updatedAt: '',
});

describe('markAppearance', () => {
  it('uses the latest highlighter wash', () => {
    const { className, style } = markAppearance([annotation('highlight', 'yellow'), annotation('highlight', 'green')]);
    expect(className).toBe('mark mark-highlight');
    expect(style.backgroundColor).toBe(ANNOTATION_PALETTE.green.wash);
  });

  it('combines a highlight with a dotted note underline', () => {
    const { className, style } = markAppearance([annotation('highlight', 'yellow'), annotation('note', 'blue')]);
    expect(className).toBe('mark mark-highlight mark-note');
    expect(style.textDecorationColor).toBe(ANNOTATION_PALETTE.blue.ink);
  });

  it('draws a plain underline', () => {
    expect(markAppearance([annotation('underline', 'red')]).className).toBe('mark mark-underline');
  });
});
