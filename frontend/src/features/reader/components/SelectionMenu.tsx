import type { RangedAnnotationKind } from '@matn/contracts';
import styles from './SelectionMenu.module.css';

interface SelectionMenuProps {
  anchor: DOMRect;
  onChoose: (kind: RangedAnnotationKind) => void;
}

const ACTIONS: Array<{ kind: RangedAnnotationKind; label: string; icon: string }> = [
  { kind: 'highlight', label: 'Highlight', icon: '🖍' },
  { kind: 'underline', label: 'Underline', icon: 'U̲' },
  { kind: 'note', label: 'Add note', icon: '✎' },
];

/** The small menu that floats above selected text when no marking tool is in hand. */
export function SelectionMenu({ anchor, onChoose }: SelectionMenuProps) {
  return (
    <div
      className={styles.menu}
      role="toolbar"
      aria-label="Mark the selected text"
      style={{ top: anchor.top - 48, left: anchor.left + anchor.width / 2 }}
      onMouseDown={(event) => event.preventDefault()}
    >
      {ACTIONS.map((action) => (
        <button key={action.kind} type="button" onClick={() => onChoose(action.kind)}>
          <span aria-hidden="true">{action.icon}</span> {action.label}
        </button>
      ))}
    </div>
  );
}
