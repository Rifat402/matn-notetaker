import { planMargins, type MeasuredNote } from './margin-plan.js';

const options = { columnCenter: 500, gap: 10, switchThreshold: 30, sameLineTolerance: 8 };
const note = (id: string, top: number, x: number, height = 20): MeasuredNote => ({ id, top, x, height });
const plan = (notes: MeasuredNote[]) =>
  [...planMargins(notes, options).entries()].map(([anchor, group]) => `${anchor}:${group.side}:${group.ids.join('+')}`);

describe('planMargins', () => {
  it('puts each note in the margin nearer its passage', () => {
    expect(plan([note('a', 0, 800), note('b', 100, 200)])).toEqual(['a:right:a', 'b:left:b']);
  });

  it('gathers notes on one line and one side into a block anchored at the first', () => {
    expect(plan([note('a', 0, 900), note('b', 2, 100), note('c', 3, 700)])).toEqual(['a:right:a+c', 'b:left:b']);
  });

  it('moves a note to the far margin when the near one is backed up', () => {
    // A tall note fills the right margin from 0 to 200; the next right-side passage at 40 would drop 170px.
    expect(plan([note('tall', 0, 900, 200), note('next', 40, 800)])).toEqual(['tall:right:tall', 'next:left:next']);
  });

  it('stays on the near side when the far side is no better by at least the threshold', () => {
    expect(plan([note('a', 0, 900, 30), note('b', 0, 100, 30), note('c', 10, 900)])).toEqual([
      'a:right:a',
      'b:left:b',
      'c:right:c',
    ]);
  });

  it('starts a new block on each new line', () => {
    expect(plan([note('a', 0, 900), note('b', 40, 900)])).toEqual(['a:right:a', 'b:right:b']);
  });
});
