import { parseShamelaReference } from './shamela-reference.js';

describe('parseShamelaReference', () => {
  it.each([
    ['9771', 9771],
    ['  9771 ', 9771],
    ['https://shamela.ws/book/9771', 9771],
    ['https://shamela.ws/book/9771/45#p1', 9771],
    ['shamela.ws/book/12', 12],
  ])('reads %s as book %i', (input, expected) => {
    expect(parseShamelaReference(input)).toBe(expected);
  });

  it.each(['', 'abc', '0', 'https://example.com/book/1', '12a', '99999999999999999999'])(
    'rejects %s',
    (input) => {
      expect(parseShamelaReference(input)).toBeNull();
    },
  );
});
