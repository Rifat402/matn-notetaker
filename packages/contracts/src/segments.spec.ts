import { segmentText } from './segments.js';

describe('segmentText', () => {
  it('returns the whole text as one uncovered segment when there are no ranges', () => {
    expect(segmentText('بسم الله', [])).toEqual([
      { start: 0, end: 8, text: 'بسم الله', rangeIds: [] },
    ]);
  });

  it('splits around a single range', () => {
    const segments = segmentText('abcdef', [{ id: 'a', startOffset: 2, endOffset: 4 }]);
    expect(segments.map((s) => [s.text, s.rangeIds])).toEqual([
      ['ab', []],
      ['cd', ['a']],
      ['ef', []],
    ]);
  });

  it('marks overlapping ranges on the shared segment only', () => {
    const segments = segmentText('abcdef', [
      { id: 'a', startOffset: 0, endOffset: 4 },
      { id: 'b', startOffset: 2, endOffset: 6 },
    ]);
    expect(segments.map((s) => [s.text, s.rangeIds])).toEqual([
      ['ab', ['a']],
      ['cd', ['a', 'b']],
      ['ef', ['b']],
    ]);
  });

  it('clips ranges that run past the text and drops empty ones', () => {
    const segments = segmentText('abc', [
      { id: 'a', startOffset: 1, endOffset: 99 },
      { id: 'b', startOffset: 50, endOffset: 60 },
    ]);
    expect(segments.map((s) => [s.text, s.rangeIds])).toEqual([
      ['a', []],
      ['bc', ['a']],
    ]);
  });

  it('reassembles to the original text', () => {
    const text = 'الحمد لله رب العالمين';
    const segments = segmentText(text, [
      { id: 'x', startOffset: 3, endOffset: 9 },
      { id: 'y', startOffset: 6, endOffset: 15 },
    ]);
    expect(segments.map((s) => s.text).join('')).toBe(text);
  });
});
