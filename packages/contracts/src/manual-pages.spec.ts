import { splitManualPages } from './manual-pages.js';

describe('splitManualPages', () => {
  it('splits on dashed separator lines', () => {
    expect(splitManualPages('first\n---\nsecond\n  -----  \nthird')).toEqual([
      'first',
      'second',
      'third',
    ]);
  });

  it('splits on form feeds and normalises Windows line endings', () => {
    expect(splitManualPages('a\r\nb\fc')).toEqual(['a\nb', 'c']);
  });

  it('drops empty pages', () => {
    expect(splitManualPages('\n---\n\n---\nonly')).toEqual(['only']);
  });

  it('keeps dashes inside a line', () => {
    expect(splitManualPages('a --- b')).toEqual(['a --- b']);
  });
});
