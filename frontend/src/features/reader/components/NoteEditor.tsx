import type { NoteStyle } from '@matn/contracts';
import { useEffect, type KeyboardEvent } from 'react';
import { CommandPanel } from '../../sources/CommandPanel';
import { useCommandPanel } from '../../sources/useCommandPanel';
import type { LinkPlace } from '../../sources/useLinkOptions';
import { STYLE_BUTTONS, styleForShortcut, toggleStyle } from '../../../shared/lib/noteFormatting';
import { useTextEdits } from '../../../shared/lib/useTextEdits';
import styles from './NoteEditor.module.css';

interface NoteEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** The student left the editor: time to save. */
  onDone: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
  /** The page the note is on, which `\page` links from. */
  place?: LinkPlace;
}

/**
 * The text box a note is written in, with bold, italic and underline, and the
 * `\` command panel for quoting ayat and ahadith and linking to the library.
 */
export function NoteEditor({ value, onChange, onDone, disabled, autoFocus, place }: NoteEditorProps) {
  const { textareaRef, applyEdit, current } = useTextEdits(value, onChange);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus, textareaRef]);

  const commands = useCommandPanel({ value, onEdit: applyEdit, place });
  const { state: panel } = commands;

  const applyStyle = (style: NoteStyle) => {
    const edit = current();
    if (edit) applyEdit(toggleStyle(edit, style));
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
        placeholder="Write a note… (\ to quote an ayah or hadith, or link to a page)"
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
