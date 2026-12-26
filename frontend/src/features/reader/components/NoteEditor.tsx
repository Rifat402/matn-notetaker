import type { NoteStyle } from '@matn/contracts';
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { CommandPanel } from '../../sources/CommandPanel';
import { useCommandPanel } from '../../sources/useCommandPanel';
import { styleForShortcut, toggleStyle, type TextEdit } from '../lib/noteFormatting';
import styles from './NoteEditor.module.css';

interface NoteEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** The student left the editor: time to save. */
  onDone: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const STYLE_BUTTONS: Array<{ style: NoteStyle; label: string; shortcut: string; glyph: string }> = [
  { style: 'bold', label: 'Bold', shortcut: 'Ctrl+B', glyph: 'B' },
  { style: 'italic', label: 'Italic', shortcut: 'Ctrl+I', glyph: 'I' },
  { style: 'underline', label: 'Underline', shortcut: 'Ctrl+U', glyph: 'U' },
];

/**
 * The text box a note is written in, with bold, italic and underline, and the
 * `\` command panel for quoting ayat and ahadith.
 */
export function NoteEditor({ value, onChange, onDone, disabled, autoFocus }: NoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  /** The selection to restore once a formatting change has been rendered. */
  const pendingSelection = useRef<Pick<TextEdit, 'selectionStart' | 'selectionEnd'> | null>(null);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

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
  const commands = useCommandPanel({ value, onEdit: applyEdit });
  const { state: panel } = commands;

  const applyStyle = (style: NoteStyle) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    applyEdit(toggleStyle({ value, selectionStart: textarea.selectionStart, selectionEnd: textarea.selectionEnd }, style));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (commands.onKeyDown(event)) {
      event.preventDefault();
      return;
    }
    const style = styleForShortcut(event);
    if (!style) return;
    event.preventDefault();
    applyStyle(style);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
        {STYLE_BUTTONS.map((button) => (
          <button
            key={button.style}
            type="button"
            className={`${styles.styleButton} ${styles[button.style]}`}
            aria-label={button.label}
            title={`${button.label} (${button.shortcut})`}
            disabled={disabled}
            // Keep the text box focused, and its selection, while the button is pressed.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => applyStyle(button.style)}
          >
            {button.glyph}
          </button>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        className={styles.body}
        aria-label="Note"
        placeholder="Write a note… (\ to quote an ayah or hadith)"
        dir="auto"
        rows={Math.min(8, Math.max(2, value.split('\n').length))}
        value={value}
        disabled={disabled}
        aria-autocomplete="list"
        aria-controls={panel.options.length > 0 ? panel.listboxId : undefined}
        aria-activedescendant={panel.options.length > 0 ? panel.optionId(panel.activeIndex) : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          commands.trackCaret(event.target);
        }}
        onSelect={(event) => commands.trackCaret(event.currentTarget)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          commands.close();
          onDone();
        }}
      />
      <CommandPanel state={panel} />
    </div>
  );
}
