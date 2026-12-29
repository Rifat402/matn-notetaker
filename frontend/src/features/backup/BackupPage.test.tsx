import { BACKUP_FORMAT, BACKUP_VERSION, type BackupCounts, type BackupFile } from '@matn/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const none: BackupCounts = { folders: 0, books: 0, notebooks: 0, marks: 0, tags: 0, cards: 0 };

const backup: BackupFile = {
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  exportedAt: '2026-12-20T10:30:00.000Z',
  folders: [{ id: '0b8f7a7e-46a1-4c39-9a35-1a3c1c8a0f01', parentId: null, name: 'الفقه' }],
  books: [],
  shelf: [],
  readingPositions: [],
  tags: [],
  annotations: [],
  reviewCards: [],
};

const backupFile = (content: unknown, name = 'matn-backup-2026-12-20.json') =>
  new File([typeof content === 'string' ? content : JSON.stringify(content)], name, { type: 'application/json' });

function serveBackup(inFile: BackupCounts, alreadyHere: BackupCounts, restored = { added: inFile, skippedMarks: 0 }) {
  const previews = recordBodies();
  const restores = recordBodies();
  server.use(
    http.post('/api/backup/preview', async ({ request }) => {
      await previews.capture(request);
      return HttpResponse.json({ exportedAt: backup.exportedAt, inFile, alreadyHere });
    }),
    http.post('/api/backup/restore', async ({ request }) => {
      await restores.capture(request);
      return HttpResponse.json(restored);
    }),
  );
  return { previews: previews.bodies, restores: restores.bodies };
}

afterEach(() => vi.unstubAllGlobals());

describe('Your data', () => {
  beforeEach(() => {
    useSessionAs();
    server.use(http.get('/api/annotations', () => HttpResponse.json({ items: [], nextCursor: null })));
  });

  it('is reached from the header and downloads a dated backup', async () => {
    const createObjectURL = vi.fn(() => 'blob:backup');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    server.use(http.get('/api/backup', () => HttpResponse.json(backup)));
    const { user } = renderApp('/notes');

    await user.click(await screen.findByRole('link', { name: 'Your data' }));
    expect(await screen.findByRole('heading', { name: 'Your data' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Download backup' }));

    expect(await screen.findByText(/^Saved as matn-backup-\d{4}-\d{2}-\d{2}\.json\./)).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it('shows what a backup would add, and adds it only when asked', async () => {
    const inFile = { ...none, folders: 2, books: 3, marks: 5, cards: 1 };
    const { previews, restores } = serveBackup(inFile, { ...none, folders: 2, books: 1 }, { added: { ...none, books: 2, marks: 4, cards: 1 }, skippedMarks: 1 });
    const { user } = renderApp('/data');

    await user.upload(await screen.findByLabelText('Backup file'), backupFile(backup));

    const table = await screen.findByRole('table');
    const row = (name: string) => within(table).getByRole('row', { name: new RegExp(`^${name}`) });
    expect(within(row('Books')).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['3', '1', '2']);
    expect(within(row('Folders')).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2', '2', '0']);
    expect(screen.getByText('Restoring will add 2 books, 5 highlights, notes and drawings and 1 revision card to your account.')).toBeInTheDocument();
    expect(previews).toEqual([backup]);
    expect(restores).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Restore' }));
    expect(await screen.findByText('Restored: added 2 books, 4 highlights, notes and drawings and 1 revision card.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('1 highlight, note or drawing couldn’t be put back');
    expect(restores).toEqual([backup]);
    expect(screen.getByRole('link', { name: 'Go to your shelf' })).toHaveAttribute('href', '/');

    await user.click(screen.getByRole('button', { name: 'Restore another file' }));
    expect(screen.getByRole('button', { name: 'Choose a backup file…' })).toBeInTheDocument();
  });

  it('says so when everything in the backup is already here, and offers no restore', async () => {
    serveBackup({ ...none, folders: 1 }, { ...none, folders: 1 });
    const { user } = renderApp('/data');
    await user.upload(await screen.findByLabelText('Backup file'), backupFile(backup));

    expect(await screen.findByText('Everything in this backup is already in your account.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose another file' }));
    expect(screen.getByRole('button', { name: 'Choose a backup file…' })).toBeInTheDocument();
  });

  it('turns away a file that is not a backup before sending anything', async () => {
    const { previews } = serveBackup(none, none);
    const { user } = renderApp('/data');

    await user.upload(await screen.findByLabelText('Backup file'), backupFile('not json', 'notes.json'));
    expect(await screen.findByRole('alert')).toHaveTextContent('notes.json: This isn’t a Matn Notetaker backup');

    await user.upload(screen.getByLabelText('Backup file'), backupFile({ ...backup, version: BACKUP_VERSION + 1 }));
    expect(await screen.findByRole('alert')).toHaveTextContent('made by a newer version of Matn Notetaker');

    await user.upload(screen.getByLabelText('Backup file'), backupFile({ ...backup, folders: [{ id: 'x', name: '' }] }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This backup file is damaged');
    expect(previews).toEqual([]);
  });
});
