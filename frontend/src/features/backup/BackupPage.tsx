import type { BackupFile, BackupPreviewDto, BackupRestoreResultDto } from '@matn/contracts';
import { useId, useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useDownloadBackup, usePreviewBackup, useRestoreBackup } from './hooks';
import { COUNT_KINDS, countsToAdd, describeCounts, totalOf } from './lib/describeCounts';
import { readBackupFile } from './lib/readBackupFile';
import styles from './BackupPage.module.css';

/** The student's own data: keep a copy of it, or bring a copy back. */
export function BackupPage() {
  return (
    <main className={styles.page}>
      <h1>Your data</h1>
      <p className={styles.lede}>Keep a copy of everything you’ve made here, or bring a copy back after a mistake or a move to a new server.</p>
      <DownloadSection />
      <RestoreSection />
    </main>
  );
}

function DownloadSection() {
  const download = useDownloadBackup();
  return (
    <section className={styles.card} aria-labelledby="backup-download">
      <h2 id="backup-download">Download a backup</h2>
      <p>One file with all of your work:</p>
      <ul className={styles.contents}>
        <li>your folders, and which books and notebooks sit in each</li>
        <li>books you pasted in or made from pages, with their text</li>
        <li>notebooks</li>
        <li>highlights, underlines, notes and drawings, with their tags</li>
        <li>where you stopped in each book, and your revision cards with their schedule</li>
      </ul>
      <p className={styles.aside}>Books from Shamela are saved as references, not copied. Restoring fetches them from Shamela again.</p>
      <div className={styles.actions}>
        <Button variant="primary" busy={download.isPending} onClick={() => download.mutate()}>
          {download.isPending ? 'Preparing…' : 'Download backup'}
        </Button>
        {download.isSuccess && (
          <p className={styles.done} role="status">
            Saved as {download.data}. Keep it somewhere other than this server.
          </p>
        )}
      </div>
      {download.isError && <ErrorMessage error={download.error} />}
    </section>
  );
}

type Stage =
  | { name: 'choose'; problem?: string }
  | { name: 'checking'; fileName: string }
  | { name: 'confirm'; fileName: string; file: BackupFile; preview: BackupPreviewDto }
  | { name: 'done'; result: BackupRestoreResultDto };

function RestoreSection() {
  const [stage, setStage] = useState<Stage>({ name: 'choose' });
  const preview = usePreviewBackup();
  const restore = useRestoreBackup();

  const check = async (chosen: File) => {
    restore.reset();
    setStage({ name: 'checking', fileName: chosen.name });
    const read = await readBackupFile(chosen);
    if (!read.ok) return setStage({ name: 'choose', problem: `${chosen.name}: ${read.problem}` });
    preview.mutate(read.file, {
      onSuccess: (answer) => setStage({ name: 'confirm', fileName: chosen.name, file: read.file, preview: answer }),
      onError: () => setStage({ name: 'choose' }),
    });
  };

  const startOver = () => {
    preview.reset();
    restore.reset();
    setStage({ name: 'choose' });
  };

  return (
    <section className={styles.card} aria-labelledby="backup-restore">
      <h2 id="backup-restore">Restore from a backup</h2>
      <p>
        Restoring only <strong>adds</strong> what your account is missing. Nothing here is changed or deleted, so restoring the same file twice is
        safe.
      </p>
      {stage.name === 'choose' && <FilePicker onChoose={check} problem={stage.problem} />}
      {preview.isError && stage.name === 'choose' && <ErrorMessage error={preview.error} />}
      {stage.name === 'checking' && (
        <p className={styles.checking} role="status">
          Reading {stage.fileName}…
        </p>
      )}
      {stage.name === 'confirm' && (
        <Confirm
          fileName={stage.fileName}
          preview={stage.preview}
          restoring={restore.isPending}
          error={restore.error}
          onRestore={() => restore.mutate(stage.file, { onSuccess: (result) => setStage({ name: 'done', result }) })}
          onCancel={startOver}
        />
      )}
      {stage.name === 'done' && <Restored result={stage.result} onAnother={startOver} />}
    </section>
  );
}

function FilePicker({ onChoose, problem }: { onChoose: (file: File) => void; problem?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [over, setOver] = useState(false);
  const take = (files: FileList | null) => {
    const chosen = files?.[0];
    if (chosen) onChoose(chosen);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files);
  };
  return (
    <>
      <div
        className={`${styles.drop} ${over ? styles.dropOver : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <p>Drop a backup file here, or</p>
        <Button variant="primary" onClick={() => input.current?.click()}>
          Choose a backup file…
        </Button>
        <label htmlFor={inputId} className="visually-hidden">
          Backup file
        </label>
        <input
          id={inputId}
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            take(event.target.files);
            // Choosing the same file again should check it again.
            event.target.value = '';
          }}
        />
        <p className={styles.aside}>Nothing changes until you’ve seen what will be added and said yes.</p>
      </div>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

const exportedOn = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });

function Confirm({
  fileName,
  preview,
  restoring,
  error,
  onRestore,
  onCancel,
}: {
  fileName: string;
  preview: BackupPreviewDto;
  restoring: boolean;
  error: unknown;
  onRestore: () => void;
  onCancel: () => void;
}) {
  const missing = countsToAdd(preview.inFile, preview.alreadyHere);
  const toAdd = totalOf(missing);
  return (
    <div className={styles.confirm}>
      <p>
        <strong>{fileName}</strong>, a backup from {exportedOn(preview.exportedAt)}.
      </p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">What</span>
            </th>
            <th scope="col">In the backup</th>
            <th scope="col">Already here</th>
            <th scope="col">Will be added</th>
          </tr>
        </thead>
        <tbody>
          {COUNT_KINDS.map(({ key, label }) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{preview.inFile[key]}</td>
              <td>{preview.alreadyHere[key]}</td>
              <td className={missing[key] > 0 ? styles.adds : undefined}>{missing[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {toAdd === 0 ? (
        <p className={styles.done} role="status">
          Everything in this backup is already in your account.
        </p>
      ) : (
        <>
          <p className={styles.summary}>Restoring will add {describeCounts(missing)} to your account.</p>
          {missing.books > 0 && <p className={styles.aside}>Books from Shamela are fetched from Shamela again, which can take a minute.</p>}
        </>
      )}
      {error !== null && <ErrorMessage error={error} />}
      <div className={styles.actions}>
        {toAdd > 0 && (
          <Button variant="primary" busy={restoring} onClick={onRestore}>
            {restoring ? 'Restoring…' : 'Restore'}
          </Button>
        )}
        <Button variant={toAdd > 0 ? 'ghost' : 'secondary'} disabled={restoring} onClick={onCancel}>
          {toAdd > 0 ? 'Cancel' : 'Choose another file'}
        </Button>
      </div>
    </div>
  );
}

function Restored({ result, onAnother }: { result: BackupRestoreResultDto; onAnother: () => void }) {
  const added = totalOf(result.added);
  return (
    <div className={styles.confirm}>
      <p className={styles.done} role="status">
        {added > 0 ? `Restored: added ${describeCounts(result.added)}.` : 'Nothing needed adding: it was all here already.'}
      </p>
      {result.skippedMarks > 0 && (
        <p className={styles.problem} role="alert">
          {result.skippedMarks === 1 ? '1 highlight, note or drawing' : `${result.skippedMarks} highlights, notes and drawings`} couldn’t be put
          back, because the page {result.skippedMarks === 1 ? 'it is' : 'they are'} on couldn’t be fetched from Shamela. Restore the same file again
          later to bring {result.skippedMarks === 1 ? 'it' : 'them'} back; nothing else will be added twice.
        </p>
      )}
      <div className={styles.actions}>
        <Link to="/" className={styles.linkButton}>
          Go to your shelf
        </Link>
        <Button variant="ghost" onClick={onAnother}>
          Restore another file
        </Button>
      </div>
    </div>
  );
}
