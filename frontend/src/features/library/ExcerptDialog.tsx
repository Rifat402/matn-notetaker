import type { BookDto } from '@matn/contracts';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useCreateExcerpt } from './hooks';
import styles from './ImportDialog.module.css';
import { useOpenBook } from './useOpenBook';

interface ExcerptDialogProps {
  open: boolean;
  onClose: () => void;
  source: BookDto;
  /** The folder the new book goes in: the one holding the copy it was made from. */
  folderId: string | null;
}

/**
 * Makes a book of the student's own from a run of another book's pages, for a
 * work printed inside a larger one. The new book keeps the author.
 */
export function ExcerptDialog({ open, onClose, source, folderId }: ExcerptDialogProps) {
  return (
    <Dialog open={open} title="Make a book from pages" onClose={onClose}>
      {open && <ExcerptForm source={source} folderId={folderId} onDone={onClose} />}
    </Dialog>
  );
}

function ExcerptForm({ source, folderId, onDone }: { source: BookDto; folderId: string | null; onDone: () => void }) {
  const id = useId();
  const [form, setForm] = useState({ title: source.title, firstPage: '1', lastPage: String(source.pageCount) });
  const createExcerpt = useCreateExcerpt();
  const openBook = useOpenBook(onDone);
  const firstPage = Number(form.firstPage);
  const lastPage = Number(form.lastPage);
  const pageCount = lastPage >= firstPage ? lastPage - firstPage + 1 : 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    createExcerpt.mutate({ sourceBookId: source.id, title: form.title, firstPage, lastPage, folderId }, { onSuccess: openBook });
  };

  return (
    <form onSubmit={submit}>
      <p className={styles.destination}>
        From <strong lang="ar">{source.title}</strong>
        {source.authorName && (
          <>
            {' '}
            by <strong lang="ar">{source.authorName}</strong>, who stays the author
          </>
        )}
        . The new book goes next to this one.
      </p>
      <Field label="Title" htmlFor={`${id}-title`}>
        <input
          id={`${id}-title`}
          required
          dir="auto"
          data-autofocus
          value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })}
        />
      </Field>
      <div className={styles.pageRange}>
        <Field label="First page" htmlFor={`${id}-first`}>
          <input
            id={`${id}-first`}
            type="number"
            required
            min={1}
            max={source.pageCount}
            value={form.firstPage}
            onChange={(event) => setForm({ ...form, firstPage: event.target.value })}
          />
        </Field>
        <Field label="Last page" htmlFor={`${id}-last`}>
          <input
            id={`${id}-last`}
            type="number"
            required
            min={Math.max(1, firstPage || 1)}
            max={source.pageCount}
            value={form.lastPage}
            onChange={(event) => setForm({ ...form, lastPage: event.target.value })}
          />
        </Field>
      </div>
      <p className={styles.hint}>
        Both pages are included: {pageCount === 1 ? '1 page' : `${pageCount} pages`} of {source.pageCount}. Your notes
        on the original stay there.
      </p>
      {createExcerpt.isError && <ErrorMessage error={createExcerpt.error} />}
      <Button type="submit" variant="primary" busy={createExcerpt.isPending}>
        Make book
      </Button>
    </form>
  );
}
