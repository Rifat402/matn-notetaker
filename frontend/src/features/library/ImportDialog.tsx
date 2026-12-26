import { splitManualPages } from '@matn/contracts';
import { useState, type FormEvent } from 'react';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useImportFromShamela, useImportManual, useShamelaLibrary } from './hooks';
import styles from './ImportDialog.module.css';
import { LibraryImportForm } from './LibraryImportForm';
import { useOpenBook } from './useOpenBook';

type Source = 'library' | 'shamela' | 'manual';

/** The place on the shelf a new book goes: the folder being looked at, or the top of the shelf. */
export interface ShelfPlace {
  folderId: string | null;
  name: string;
}

interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  destination: ShelfPlace;
}

/**
 * Adds a book to the place the student is looking at. A book already in
 * another folder gets a second copy here, since each place holds a book once.
 */
export function ImportDialog({ open, onClose, destination }: ImportDialogProps) {
  const [chosen, setChosen] = useState<Source | null>(null);
  // Asking for every book once tells us whether the server has a local library.
  const library = useShamelaLibrary('', open);
  const hasLibrary = library.data?.available === true;
  const source = chosen ?? (hasLibrary ? 'library' : 'shamela');
  return (
    <Dialog open={open} title="Add a matn to your shelf" onClose={onClose}>
      <div className={styles.tabs} role="tablist" aria-label="Import source">
        {hasLibrary && (
          <TabButton active={source === 'library'} onClick={() => setChosen('library')}>
            My Shamela library
          </TabButton>
        )}
        <TabButton active={source === 'shamela'} onClick={() => setChosen('shamela')}>
          {hasLibrary ? 'By Shamela link' : 'From al-Maktaba al-Shamela'}
        </TabButton>
        <TabButton active={source === 'manual'} onClick={() => setChosen('manual')}>
          Paste text
        </TabButton>
      </div>
      <p className={styles.destination}>
        It goes in: <strong dir="auto">📁 {destination.name}</strong>
      </p>
      <ImportForm source={source} folderId={destination.folderId} onDone={onClose} />
    </Dialog>
  );
}

interface FormProps {
  folderId: string | null;
  onDone: () => void;
}

function ImportForm({ source, ...props }: FormProps & { source: Source }) {
  switch (source) {
    case 'library':
      return <LibraryImportForm {...props} />;
    case 'shamela':
      return <ShamelaImportForm {...props} />;
    case 'manual':
      return <ManualImportForm {...props} />;
  }
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" role="tab" aria-selected={active} className={styles.tab} onClick={onClick}>
      {children}
    </button>
  );
}

function ShamelaImportForm({ folderId, onDone }: FormProps) {
  const [reference, setReference] = useState('');
  const importBook = useImportFromShamela();
  const openBook = useOpenBook(onDone);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    importBook.mutate({ reference, folderId }, { onSuccess: openBook });
  };

  return (
    <form onSubmit={submit}>
      <Field label="Shamela book link or number" htmlFor="shamela-reference" hint="For example https://shamela.ws/book/11430 or 11430. Pages are fetched as you read them.">
        <input
          id="shamela-reference"
          required
          dir="ltr"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          placeholder="https://shamela.ws/book/…"
        />
      </Field>
      {importBook.isError && <ErrorMessage error={importBook.error} />}
      <Button type="submit" variant="primary" busy={importBook.isPending}>
        Import
      </Button>
    </form>
  );
}

function ManualImportForm({ folderId, onDone }: FormProps) {
  const [form, setForm] = useState({ title: '', authorName: '', text: '' });
  const importBook = useImportManual();
  const openBook = useOpenBook(onDone);
  const pageCount = splitManualPages(form.text).length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    importBook.mutate(
      { title: form.title, text: form.text, authorName: form.authorName || undefined, folderId },
      { onSuccess: openBook },
    );
  };

  return (
    <form onSubmit={submit}>
      <Field label="Title" htmlFor="manual-title">
        <input id="manual-title" required dir="auto" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="Author (optional)" htmlFor="manual-author">
        <input id="manual-author" dir="auto" value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
      </Field>
      <Field label="Text" htmlFor="manual-text" hint={`Put a line of --- between pages. ${pageCount} page${pageCount === 1 ? '' : 's'} so far.`}>
        <textarea
          id="manual-text"
          required
          rows={8}
          dir="rtl"
          lang="ar"
          value={form.text}
          onChange={(e) => setForm({ ...form, text: e.target.value })}
        />
      </Field>
      {importBook.isError && <ErrorMessage error={importBook.error} />}
      <Button type="submit" variant="primary" busy={importBook.isPending} disabled={pageCount === 0}>
        Add to shelf
      </Button>
    </form>
  );
}
