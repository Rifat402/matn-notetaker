import type { NotebookDto } from '@matn/contracts';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/api/http';
import { downloadBlob } from '../../shared/lib/downloadBlob';
import { Button } from '../../shared/ui/Button';
import { useDialogs } from '../../shared/ui/dialogs/dialogsContext';
import { Menu } from '../../shared/ui/Menu';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useMenuState } from '../../shared/ui/useMenuState';
import { useDeleteNotebook, useExportNotebook, useNotebook, useNotebookAutosave, useRenameNotebook, type SaveStatus } from './hooks';
import { fileNameFor } from './lib/notebookText';
import { MarkdownEditor } from './MarkdownEditor';
import { MarkdownPreview } from './MarkdownPreview';
import styles from './NotebookPage.module.css';

/** One notebook open for writing. */
export function NotebookPage() {
  const { notebookId = '' } = useParams();
  const notebook = useNotebook(notebookId);
  if (notebook.isPending) return <Spinner />;
  if (notebook.isError) {
    return notebook.error instanceof ApiError && [400, 404].includes(notebook.error.status) ? (
      <EmptyState title="Notebook not found">
        <Link to="/">Back to your shelf</Link>
      </EmptyState>
    ) : (
      <ErrorMessage error={notebook.error} />
    );
  }
  // Keyed: another notebook starts with its own text and save state.
  return <NotebookWorkspace key={notebook.data.id} notebook={notebook.data} />;
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  failed: 'Not saved',
};

function NotebookWorkspace({ notebook }: { notebook: NotebookDto }) {
  const autosave = useNotebookAutosave(notebook);
  const exportPdf = useExportNotebook(autosave.flush);
  const remove = useDeleteNotebook();
  const dialogs = useDialogs();
  const navigate = useNavigate();
  const menu = useMenuState();
  const [view, setView] = useNotebookView();

  const downloadMarkdown = () =>
    downloadBlob(new Blob([autosave.body], { type: 'text/markdown;charset=utf-8' }), `${fileNameFor(notebook.title)}.md`);

  const deleteNotebook = async () => {
    const sure = await dialogs.confirm({
      title: `Delete "${notebook.title}"?`,
      message: 'The notebook and everything in it will be gone for good, from every folder it is in.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!sure) return;
    autosave.discard();
    remove.mutate(notebook.id, { onSuccess: () => navigate('/') });
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to="/" className={styles.back}>
          ← Shelf
        </Link>
        <TitleField notebook={notebook} />
        <p className={`${styles.status} ${autosave.status === 'failed' ? styles.failed : ''}`} role="status">
          {STATUS_TEXT[autosave.status]}
        </p>
        <div className={styles.actions}>
          <div className={styles.views} role="group" aria-label="View">
            {VIEWS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={styles.view}
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="primary" busy={exportPdf.isPending} onClick={() => exportPdf.run({ id: notebook.id, title: notebook.title })}>
            Export PDF
          </Button>
          <Menu
            label={`Actions for ${notebook.title}`}
            state={menu}
            items={[
              { label: 'Download Markdown (.md)', onSelect: downloadMarkdown },
              { label: 'Delete…', onSelect: () => void deleteNotebook(), danger: true },
            ]}
          />
        </div>
      </header>
      {autosave.status === 'failed' && (
        <div className={styles.problem}>
          <ErrorMessage error={autosave.error} />
          <Button onClick={() => void autosave.flush()}>Try again</Button>
        </div>
      )}
      {exportPdf.isError && <ErrorMessage error={exportPdf.error} />}
      {remove.isError && <ErrorMessage error={remove.error} />}
      <div className={`${styles.workspace} ${view === 'split' ? styles.split : ''}`}>
        {/* Hidden rather than removed in Preview, so the text box keeps its undo history and caret. */}
        <div className={styles.pane} hidden={view === 'preview'}>
          <MarkdownEditor value={autosave.body} onChange={autosave.change} onBlur={() => void autosave.flush()} />
        </div>
        {view !== 'write' && <MarkdownPreview text={autosave.body} />}
      </div>
    </main>
  );
}

type NotebookView = 'write' | 'split' | 'preview';

const VIEWS: { value: NotebookView; label: string }[] = [
  { value: 'write', label: 'Write' },
  { value: 'split', label: 'Side by side' },
  { value: 'preview', label: 'Preview' },
];

const VIEW_KEY = 'matn.notebookView';

/** Which panes a notebook shows; the choice is remembered for the next notebook opened. */
function useNotebookView() {
  const [view, setView] = useState<NotebookView>(() => {
    const saved = readStored(VIEW_KEY);
    return VIEWS.some((option) => option.value === saved) ? (saved as NotebookView) : 'split';
  });
  const choose = (next: NotebookView) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Storage can be off (private windows); the choice then lasts only this visit.
    }
  };
  return [view, choose] as const;
}

function readStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The notebook's title, renamed in place: Enter or leaving the box saves it, Escape puts it back. */
function TitleField({ notebook }: { notebook: NotebookDto }) {
  const rename = useRenameNotebook();
  const [title, setTitle] = useState(notebook.title);

  const commit = () => {
    const next = title.trim();
    if (!next) setTitle(notebook.title);
    else if (next !== notebook.title) rename.mutate({ id: notebook.id, title: next }, { onError: () => setTitle(notebook.title) });
  };

  return (
    <div className={styles.titleField}>
      <input
        className={styles.title}
        aria-label="Notebook title"
        dir="auto"
        maxLength={200}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setTitle(notebook.title);
            // Put back before leaving, so leaving does not save the half-typed title.
            requestAnimationFrame(() => (event.target as HTMLInputElement).blur());
          }
        }}
      />
      {rename.isError && <ErrorMessage error={rename.error} />}
    </div>
  );
}
