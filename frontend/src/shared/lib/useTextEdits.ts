import { useLayoutEffect, useRef } from 'react';
import type { TextEdit } from './textEdit';

/**
 * Programmatic changes to a controlled text box, such as wrapping the
 * selection in markers or inserting a citation, that keep the selection where
 * the change puts it: React sets the new value first, and the selection is
 * restored once that value is on screen.
 */
export function useTextEdits(value: string, onChange: (value: string) => void) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<Pick<TextEdit, 'selectionStart' | 'selectionEnd'> | null>(null);

  useLayoutEffect(() => {
    const selection = pendingSelection.current;
    if (!selection || !textareaRef.current) return;
    textareaRef.current.setSelectionRange(selection.selectionStart, selection.selectionEnd);
    pendingSelection.current = null;
  }, [value]);

  const applyEdit = (edit: TextEdit) => {
    pendingSelection.current = edit;
    onChange(edit.value);
  };

  /** The text box's value and selection now, for working out the next edit. */
  const current = (): TextEdit | null => {
    const textarea = textareaRef.current;
    return textarea ? { value, selectionStart: textarea.selectionStart, selectionEnd: textarea.selectionEnd } : null;
  };

  return { textareaRef, applyEdit, current };
}
