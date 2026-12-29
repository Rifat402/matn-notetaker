import { toggleLineStyle } from './lineFormatting';

const caret = (value: string, at = value.length) => ({ value, selectionStart: at, selectionEnd: at });

describe('toggleLineStyle', () => {
  it('makes the caret’s line a heading, and back', () => {
    const heading = toggleLineStyle(caret('مقدمة\nباب', 2), 'heading');
    expect(heading).toEqual({ value: '## مقدمة\nباب', selectionStart: 5, selectionEnd: 5 });
    expect(toggleLineStyle(heading, 'heading')).toEqual({ value: 'مقدمة\nباب', selectionStart: 2, selectionEnd: 2 });
  });

  it('turns any heading level into the toolbar’s', () => {
    expect(toggleLineStyle(caret('# باب'), 'heading').value).toBe('باب');
  });

  it('numbers every selected line, skipping blank ones', () => {
    const value = 'أ\n\nب\nج';
    const edit = toggleLineStyle({ value, selectionStart: 0, selectionEnd: value.length }, 'numbered');
    expect(edit.value).toBe('1. أ\n\n2. ب\n3. ج');
    expect(edit.selectionStart).toBe(3);
    expect(edit.selectionEnd).toBe(edit.value.length);
  });

  it('adds the prefix to lines missing it before taking any off', () => {
    const value = '- أ\nب';
    expect(toggleLineStyle({ value, selectionStart: 0, selectionEnd: value.length }, 'bullet').value).toBe('- أ\n- ب');
  });

  it('ignores the line after a selection that ends with a line break', () => {
    expect(toggleLineStyle({ value: 'أ\nب', selectionStart: 0, selectionEnd: 2 }, 'quote').value).toBe('> أ\nب');
  });

  it('keeps a caret that sat inside a prefix being removed at the line’s start', () => {
    expect(toggleLineStyle(caret('> قال', 1), 'quote')).toEqual({ value: 'قال', selectionStart: 0, selectionEnd: 0 });
  });
});
