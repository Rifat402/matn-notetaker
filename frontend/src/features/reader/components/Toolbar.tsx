import { ANNOTATION_COLORS, ANNOTATION_PALETTE } from '@matn/contracts';
import { FONT_SCALE_MAX, FONT_SCALE_MIN, useReaderStore, type ReaderTool } from '../readerStore';
import styles from './Toolbar.module.css';

const TOOLS: Array<{ tool: ReaderTool; label: string; icon: string; shortcut: string }> = [
  { tool: 'select', label: 'Select', icon: '↖', shortcut: 'V' },
  { tool: 'highlight', label: 'Highlighter', icon: '🖍', shortcut: 'H' },
  { tool: 'underline', label: 'Underline', icon: 'U̲', shortcut: 'U' },
  { tool: 'note', label: 'Margin note', icon: '✎', shortcut: 'N' },
  { tool: 'pen', label: 'Pen', icon: '✒', shortcut: 'P' },
  { tool: 'eraser', label: 'Eraser', icon: '⌫', shortcut: 'E' },
];

/** The pencil case: what is in hand, in which colour, and the type size. */
export function Toolbar() {
  const { tool, color, fontScale, setTool, setColor, enlargeText, shrinkText } = useReaderStore();
  return (
    <div className={`${styles.toolbar} no-print`} role="toolbar" aria-label="Annotation tools">
      <div className={styles.group}>
        {TOOLS.map((item) => (
          <button
            key={item.tool}
            type="button"
            className={styles.tool}
            aria-pressed={tool === item.tool}
            aria-label={item.label}
            title={`${item.label} (${item.shortcut})`}
            onClick={() => setTool(item.tool)}
          >
            <span aria-hidden="true">{item.icon}</span>
          </button>
        ))}
      </div>
      <div className={styles.group} role="radiogroup" aria-label="Ink colour">
        {ANNOTATION_COLORS.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={color === name}
            aria-label={name}
            title={name}
            className={styles.swatch}
            style={{ background: ANNOTATION_PALETTE[name].ink }}
            onClick={() => setColor(name)}
          />
        ))}
      </div>
      <div className={styles.group}>
        <button type="button" className={styles.tool} aria-label="Smaller text" disabled={fontScale <= FONT_SCALE_MIN} onClick={shrinkText}>
          A−
        </button>
        <button type="button" className={styles.tool} aria-label="Larger text" disabled={fontScale >= FONT_SCALE_MAX} onClick={enlargeText}>
          A+
        </button>
      </div>
    </div>
  );
}
