import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { BookCard } from './BookCard';
import { FolderList, type FolderCounts, type FolderView } from './FolderList';
import {
  useAddShelfEntry,
  useCreateFolder,
  useDeleteFolder,
  useFolders,
  useMoveShelfEntry,
  useRemoveShelfEntry,
  useShelf,
  useUpdateFolder,
} from './hooks';
import { ImportDialog } from './ImportDialog';
import { buildFolderTree, descendantIds, flattenTree, folderPath, pathLabel } from './lib/folderTree';
import styles from './LibraryPage.module.css';
import { MoveFolderDialog } from './MoveFolderDialog';

const LOOSE = 'none';

export function LibraryPage() {
  const shelf = useShelf();
  const folders = useFolders();
  const remove = useRemoveShelfEntry();
  const move = useMoveShelfEntry();
  const addCopy = useAddShelfEntry();
  const deleteFolder = useDeleteFolder();
  const [importing, setImporting] = useState(false);
  const [view, setView] = useFolderView();

  const folderList = useMemo(() => folders.data ?? [], [folders.data]);
  const entries = useMemo(() => shelf.data ?? [], [shelf.data]);
  const counts = useMemo(() => countByFolder(entries, folderList), [entries, folderList]);
  const placesByBook = useMemo(() => placesOf(entries), [entries]);
  const folderOptions = useMemo(
    () => flattenTree(buildFolderTree(folderList)).map(({ folder }) => ({ id: folder.id, label: pathLabel(folderList, folder.id) })),
    [folderList],
  );
  // A folder deleted elsewhere (or a stale link) falls back to every book.
  const current = view.kind === 'folder' ? folderList.find((folder) => folder.id === view.id) : undefined;
  const shown: FolderView = view.kind === 'folder' && folders.data && !current ? { kind: 'all' } : view;
  const visible = entries.filter((entry) => inView(entry, shown));
  const subfolders = current ? folderList.filter((folder) => folder.parentId === current.id) : [];
  const heading = shown.kind === 'loose' ? 'Not in a folder' : (current?.name ?? 'My shelf');

  return (
    <main className={styles.page}>
      {current && <Breadcrumbs folders={folderList} current={current} onSelect={setView} />}
      <header className={styles.header}>
        <h1 dir="auto">{heading}</h1>
        <div className={styles.headerActions}>
          {current && (
            <FolderActions
              folder={current}
              folders={folderList}
              onSelect={setView}
              onDelete={(folder) => {
                // Leave the folder first: once it is gone, nothing on screen is left to do it.
                setView(folder.parentId ? { kind: 'folder', id: folder.parentId } : { kind: 'all' });
                deleteFolder.mutate(folder.id);
              }}
            />
          )}
          <Button variant="primary" onClick={() => setImporting(true)}>
            + Add a matn
          </Button>
        </div>
      </header>
      {shelf.isPending && <Spinner />}
      {shelf.isError && <ErrorMessage error={shelf.error} />}
      {move.isError && <ErrorMessage error={move.error} />}
      {addCopy.isError && <ErrorMessage error={addCopy.error} />}
      {deleteFolder.isError && <ErrorMessage error={deleteFolder.error} />}
      {shelf.data?.length === 0 && folderList.length === 0 && (
        <EmptyState title="Your shelf is empty">
          <p>Import a matn from al-Maktaba al-Shamela, or paste one in, and start annotating it like a book.</p>
          <Button variant="primary" onClick={() => setImporting(true)}>
            Add your first matn
          </Button>
        </EmptyState>
      )}
      {shelf.data && (shelf.data.length > 0 || folderList.length > 0) && (
        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label="Folders">
            <h2>Folders</h2>
            <FolderList folders={folderList} view={shown} counts={counts} onSelect={setView} />
          </aside>
          <div>
            {subfolders.length > 0 && (
              <ul className={styles.subfolders} aria-label="Subfolders">
                {subfolders.map((folder) => (
                  <li key={folder.id}>
                    <button type="button" className={styles.subfolder} onClick={() => setView({ kind: 'folder', id: folder.id })}>
                      <span aria-hidden="true">📁</span>
                      <span dir="auto">{folder.name}</span>
                      <span className={styles.subfolderCount}>{bookCountLabel(counts.total.get(folder.id) ?? 0)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {visible.length > 0 ? (
              <section className={styles.grid} aria-label="Books on your shelf">
                {visible.map((entry) => (
                  <BookCard
                    key={entry.id}
                    entry={entry}
                    folderOptions={folderOptions}
                    occupied={placesByBook.get(entry.book.id) ?? new Set()}
                    onRemove={(entryId) => remove.mutate(entryId)}
                    onMove={(entryId, folderId) => move.mutate({ entryId, folderId })}
                    onAddCopy={(bookId, folderId) => addCopy.mutate({ bookId, folderId })}
                  />
                ))}
              </section>
            ) : (
              subfolders.length === 0 && (
                <p className={styles.emptyFolder}>
                  {shown.kind === 'folder' ? 'This folder is empty. Choose it from the folder menu under a book to file the book here.' : 'No books here.'}
                </p>
              )
            )}
          </div>
        </div>
      )}
      <ImportDialog open={importing} onClose={() => setImporting(false)} />
    </main>
  );
}

function Breadcrumbs({ folders, current, onSelect }: { folders: FolderDto[]; current: FolderDto; onSelect: (view: FolderView) => void }) {
  const ancestors = folderPath(folders, current.id).slice(0, -1);
  return (
    <nav aria-label="Folder path" className={styles.breadcrumbs}>
      <button type="button" onClick={() => onSelect({ kind: 'all' })}>
        My shelf
      </button>
      {ancestors.map((folder) => (
        <span key={folder.id}>
          <span aria-hidden="true"> › </span>
          <button type="button" dir="auto" onClick={() => onSelect({ kind: 'folder', id: folder.id })}>
            {folder.name}
          </button>
        </span>
      ))}
    </nav>
  );
}

/** What can be done with the open folder: add a folder inside it, rename, move or delete it. */
interface FolderActionsProps {
  folder: FolderDto;
  folders: FolderDto[];
  onSelect: (view: FolderView) => void;
  onDelete: (folder: FolderDto) => void;
}

function FolderActions({ folder, folders, onSelect, onDelete }: FolderActionsProps) {
  const create = useCreateFolder();
  const update = useUpdateFolder();
  const [moving, setMoving] = useState(false);

  const promptSubfolder = () => {
    const name = window.prompt(`New folder inside "${folder.name}"`)?.trim();
    if (name) create.mutate({ name, parentId: folder.id }, { onSuccess: (created) => onSelect({ kind: 'folder', id: created.id }) });
  };

  const promptRename = () => {
    const name = window.prompt('Rename folder', folder.name)?.trim();
    if (name && name !== folder.name) update.mutate({ id: folder.id, name });
  };

  const confirmDelete = () => {
    const nested = descendantIds(folders, folder.id).size;
    const inside = nested === 0 ? '' : nested === 1 ? ' and the folder inside it' : ` and the ${nested} folders inside it`;
    if (!window.confirm(`Delete the folder "${folder.name}"${inside}? The books stay on your shelf.`)) return;
    onDelete(folder);
  };

  const error = create.error ?? update.error;

  return (
    <>
      {error && <ErrorMessage error={error} />}
      <Button variant="ghost" busy={create.isPending} onClick={promptSubfolder}>
        + Subfolder
      </Button>
      <Button variant="ghost" aria-label={`Rename folder ${folder.name}`} onClick={promptRename}>
        Rename
      </Button>
      <Button variant="ghost" aria-label={`Move folder ${folder.name}`} onClick={() => setMoving(true)}>
        Move
      </Button>
      <Button variant="ghost" aria-label={`Delete folder ${folder.name}`} onClick={confirmDelete}>
        Delete
      </Button>
      <MoveFolderDialog folder={moving ? folder : undefined} folders={folders} onClose={() => setMoving(false)} />
    </>
  );
}

/** The folder being shown lives in the URL (?folder=<id> or ?folder=none), so it survives reloads and Back. */
function useFolderView(): [FolderView, (view: FolderView) => void] {
  const [params, setParams] = useSearchParams();
  const folder = params.get('folder');
  const view: FolderView = !folder ? { kind: 'all' } : folder === LOOSE ? { kind: 'loose' } : { kind: 'folder', id: folder };
  const setView = (next: FolderView) => setParams(next.kind === 'all' ? {} : { folder: next.kind === 'loose' ? LOOSE : next.id });
  return [view, setView];
}

/** A folder shows the books filed directly in it; its subfolders appear as folders above them. */
function inView(entry: ShelfEntryDto, view: FolderView): boolean {
  if (view.kind === 'all') return true;
  if (view.kind === 'loose') return entry.folderId === null;
  return entry.folderId === view.id;
}

function countByFolder(entries: ShelfEntryDto[], folders: FolderDto[]): FolderCounts {
  const direct = new Map<string, number>();
  let loose = 0;
  for (const { folderId } of entries) {
    if (folderId) direct.set(folderId, (direct.get(folderId) ?? 0) + 1);
    else loose += 1;
  }
  const total = new Map<string, number>();
  for (const folder of folders) {
    let sum = direct.get(folder.id) ?? 0;
    for (const id of descendantIds(folders, folder.id)) sum += direct.get(id) ?? 0;
    total.set(folder.id, sum);
  }
  return { all: entries.length, loose, total };
}

/** For each book, the folders it already sits in ('' for no folder). */
function placesOf(entries: ShelfEntryDto[]): Map<string, Set<string>> {
  const places = new Map<string, Set<string>>();
  for (const entry of entries) {
    const set = places.get(entry.book.id) ?? new Set<string>();
    set.add(entry.folderId ?? '');
    places.set(entry.book.id, set);
  }
  return places;
}

function bookCountLabel(count: number): string {
  return count === 1 ? '1 book' : `${count} books`;
}
