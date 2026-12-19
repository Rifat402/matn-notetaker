import { getSelectionOffsets, trimWhitespace } from './selection';

describe('trimWhitespace', () => {
  it('drops whitespace at both ends', () => {
    expect(trimWhitespace('  abc  ', 0, 7)).toEqual({ startOffset: 2, endOffset: 5 });
  });

  it('returns null for a selection of only whitespace', () => {
    expect(trimWhitespace('a   b', 1, 4)).toBeNull();
  });
});

describe('getSelectionOffsets', () => {
  it('measures offsets across nested mark spans', () => {
    const container = document.createElement('div');
    container.innerHTML = 'بسم <span class="mark">الله <b>الرحمن</b></span> الرحيم';
    document.body.append(container);
    const bold = container.querySelector('b')!.firstChild!;
    const tail = container.lastChild!;
    const range = document.createRange();
    range.setStart(bold, 2);
    range.setEnd(tail, 4);
    expect(getSelectionOffsets(container, range)).toEqual({ startOffset: 11, endOffset: 19 });
    expect(container.textContent!.slice(11, 19)).toBe(range.toString());
    container.remove();
  });

  it('ignores selections outside the container or collapsed ones', () => {
    const container = document.createElement('div');
    container.textContent = 'text';
    const outside = document.createElement('p');
    outside.textContent = 'elsewhere';
    document.body.append(container, outside);
    const range = document.createRange();
    range.selectNodeContents(outside);
    expect(getSelectionOffsets(container, range)).toBeNull();
    range.setStart(container.firstChild!, 1);
    range.collapse(true);
    expect(getSelectionOffsets(container, range)).toBeNull();
    container.remove();
    outside.remove();
  });
});
