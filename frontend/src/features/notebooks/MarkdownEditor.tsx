import { useState, type KeyboardEvent } from 'react';
import { caretLineBottom } from '../../shared/lib/caretPosition';
import { STYLE_BUTTONS, styleForShortcut, toggleStyle } from '../../shared/lib/noteFormatting';
import type { TextEdit } from '../../shared/lib/textEdit';
import { useTextEdits } from '../../shared/lib/useTextEdits';
import { CommandPanel } from '../sources/CommandPanel';
import { useCommandPanel } from '../sources/useCommandPanel';
import { LINE_BUTTONS, toggleLineStyle } from './lib/lineFormatting';
import styles from './MarkdownEditor.module.css';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

/** Room between the caret's line and the command panel under it. */
const PANEL_GAP_PX = 4;

/**
 * A notebook's text box: Markdown typed as is, with buttons for the same
 * bold, italic and underline as notes, for headings, lists and quotes, and
 * the `\` command panel for quoting ayat and ahadith, opened under the caret.
 */
export function MarkdownEditor({ value, onChange, onBlur }: MarkdownEditorProps) {
  const { textareaRef, applyEdit, current } = useTextEdits(value, onChange);
  const commands = useCommandPanel({ value, onEdit: applyEdit });
  const { state: panel } = commands;
  const [panelTop, setPanelTop] = useState<number | undefined>(undefined);

  const apply = (change: (edit: TextEdit) => TextEdit) => {
    const edit = current();
    if (edit) applyEdit(change(edit));
  };

  /** Follows the caret: the command under it, and where its line is for the panel. */
  const trackCaret = (textarea: HTMLTextAreaElement) => {
    commands.trackCaret(textarea);
    const line = caretLineBottom(textarea, textarea.selectionStart);
    const visible = Math.min(Math.max(line, 0), textarea.clientHeight);
    setPanelTop(textarea.offsetTop + visible + PANEL_GAP_PX);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (commands.onKeyDown(event)) {
      event.preventDefault();
      return;
    }
    const style = styleForShortcut(event);
    if (!style) return;
    event.preventDefault();
    apply((edit) => toggleStyle(edit, style));
  };

  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
        {STYLE_BUTTONS.map((button) => (
          <button
            key={button.style}
            type="button"
            className={`${styles.toolButton} ${styles[button.style]}`}
            aria-label={button.label}
            title={`${button.label} (${button.shortcut})`}
            onMouseDown={keepFocus}
            onClick={() => apply((edit) => toggleStyle(edit, button.style))}
          >
            {button.glyph}
          </button>
        ))}
        <span className={styles.separator} aria-hidden="true" />
        {LINE_BUTTONS.map((button) => (
          <button
            key={button.style}
            type="button"
            className={styles.toolButton}
            aria-label={button.label}
            title={button.label}
            onMouseDown={keepFocus}
            onClick={() => apply((edit) => toggleLineStyle(edit, button.style))}
          >
            {button.glyph}
          </button>
        ))}
        <span className={styles.hint}>Markdown · \ to quote an ayah or hadith, or to link to a book</span>
      </div>
      <textarea
        ref={textareaRef}
        className={styles.body}
        aria-label="Notebook text"
        placeholder={'# A heading\n\nWrite freely… type \\quran.2:255 or \\bukhari.1 to quote.'}
        dir="auto"
        spellCheck={false}
        value={value}
        aria-autocomplete="list"
        aria-controls={panel.options.length > 0 ? panel.listboxId : undefined}
        aria-activedescendant={panel.options.length > 0 ? panel.optionId(panel.activeIndex) : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          trackCaret(event.target);
        }}
        onSelect={(event) => trackCaret(event.currentTarget)}
        onScroll={(event) => panel.command && trackCaret(event.currentTarget)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          commands.close();
          onBlur?.();
        }}
      />
      <CommandPanel state={panel} top={panelTop} />
    </div>
  );
}
