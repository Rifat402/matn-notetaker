import type { ExportLayout } from '@matn/contracts';
import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useExportNotes } from './hooks';
import styles from './ExportDialog.module.css';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  bookId?: string;
  tagId?: string;
  scopeLabel: string;
}

const LAYOUTS: Array<{ value: ExportLayout; title: string; description: string }> = [
  { value: 'excerpts', title: 'Excerpts', description: 'Only the passages you marked, each with its note. Good for revision.' },
  { value: 'pages', title: 'Annotated pages', description: 'Every annotated page in full with your marks, and each note in the margin beside its passage, as you would write in the book.' },
];

export function ExportDialog({ open, onClose, bookId, tagId, scopeLabel }: ExportDialogProps) {
  const [layout, setLayout] = useState<ExportLayout>('excerpts');
  const exportNotes = useExportNotes();

  return (
    <Dialog open={open} title="Export to PDF" onClose={onClose}>
      <p className={styles.scope}>{scopeLabel}</p>
      <fieldset className={styles.layouts}>
        <legend>Layout</legend>
        {LAYOUTS.map((option) => (
          <label key={option.value} className={styles.layout}>
            <input type="radio" name="layout" value={option.value} checked={layout === option.value} onChange={() => setLayout(option.value)} />
            <span>
              <strong>{option.title}</strong>
              <small>{option.description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {exportNotes.isError && <ErrorMessage error={exportNotes.error} />}
      <Button variant="primary" busy={exportNotes.isPending} onClick={() => exportNotes.mutate({ bookId, tagId, layout }, { onSuccess: onClose })}>
        {exportNotes.isPending ? 'Preparing PDF…' : 'Download PDF'}
      </Button>
    </Dialog>
  );
}
