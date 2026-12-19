import { stackMarginNotes } from './marginLayout';

describe('stackMarginNotes', () => {
  it('keeps notes level with their passages when there is room', () => {
    const tops = stackMarginNotes([
      { id: 'a', desiredTop: 0, height: 50 },
      { id: 'b', desiredTop: 200, height: 50 },
    ]);
    expect([...tops]).toEqual([
      ['a', 0],
      ['b', 200],
    ]);
  });

  it('pushes crowded notes down without overlapping, in page order', () => {
    const tops = stackMarginNotes(
      [
        { id: 'late', desiredTop: 30, height: 40 },
        { id: 'early', desiredTop: 10, height: 40 },
      ],
      10,
    );
    expect(tops.get('early')).toBe(10);
    expect(tops.get('late')).toBe(60);
  });
});
