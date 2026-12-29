import { NOTE_MARKERS, type NoteStyle } from '@matn/contracts';
import type { TextEdit } from './textEdit';

export type { TextEdit };

/** The formatting buttons of a text box, in toolbar order. */
export const STYLE_BUTTONS: ReadonlyArray<{ style: NoteStyle; label: string; shortcut: string; glyph: string }> = [
  { style: 'bold', label: 'Bold', shortcut: 'Ctrl+B', glyph: 'B' },
  { style: 'italic', label: 'Italic', shortcut: 'Ctrl+I', glyph: 'I' },
  { style: 'underline', label: 'Underline', shortcut: 'Ctrl+U', glyph: 'U' },
];

/**
 * Wraps the selected text in a style's markers, or unwraps it when it is
 * already wrapped. With nothing selected, it leaves an empty pair with the
 * caret between them, ready for typing.
 */
export function toggleStyle(edit: TextEdit, style: NoteStyle): TextEdit {
  const marker = NOTE_MARKERS[style];
  const { value, selectionStart: start, selectionEnd: end } = edit;
  const before = value.slice(0, start);
  const after = value.slice(end);
  // Already wrapped: "**|word|**". A single "*" must not be half of a "**".
  const wrapped =
    before.endsWith(marker) &&
    after.startsWith(marker) &&
    (marker !== '*' || (!before.endsWith('**') && !after.startsWith('**')) || isBoldAndItalic(before, after));
  if (wrapped) {
    return {
      value: before.slice(0, -marker.length) + value.slice(start, end) + after.slice(marker.length),
      selectionStart: start - marker.length,
      selectionEnd: end - marker.length,
    };
  }
  return {
    value: before + marker + value.slice(start, end) + marker + after,
    selectionStart: start + marker.length,
    selectionEnd: end + marker.length,
  };
}

/** "***word***": italic inside bold, so the innermost "*" belongs to italic. */
function isBoldAndItalic(before: string, after: string): boolean {
  return before.endsWith('***') && after.startsWith('***');
}

/** The style a Ctrl/⌘ shortcut toggles, if any. */
export function styleForShortcut(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): NoteStyle | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  if (key === 'b') return 'bold';
  if (key === 'i') return 'italic';
  if (key === 'u') return 'underline';
  return null;
}
