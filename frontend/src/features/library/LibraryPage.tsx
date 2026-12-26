import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { useMemo, useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { Menu } from '../../shared/ui/Menu';
import { useMenuState } from '../../shared/ui/useMenuState';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { BookCard } from './BookCard';
import drop from './dropTarget.module.css';
import { FolderList, type FolderCounts } from './FolderList';
import { FolderTile } from './FolderTile';
import { useFolders, useShelf } from './hooks';
import { ImportDialog } from './ImportDialog';
import { descendantIds, folderPath, pathLabel } from './lib/folderTree';
import styles from './LibraryPage.module.css';
import { useShelfDropTarget } from './shelfDnd';
import { ShelfDragAndDrop } from './ShelfDragAndDrop';
import { SHELF_ROOT_NAME, useShelfCommands, type ShelfCommands } from './useShelfCommands';
import { useShelfView, type ShelfView } from './useShelfView';

/**
 * The shelf as a file manager: folders hold books and other folders, and
 * books and folders are dragged where they belong (Ctrl or Alt copies a book).
 * Everything dragging does is also in each item's ⋯ menu.
 */
export function LibraryPage() {
  const shelf = useShelf();
  const folders = useFolders();
  const [importing, setImporting] = useState(false);
  const [requestedView, setView] = useShelfView();

  const folderList = useMemo(() => folders.data ?? [], [folders.data]);
  const entries = useMemo(() => shelf.data ?? [], [shelf.data]);
  const counts = useMemo(() => countByFolder(entries, folderList), [entries, folderList]);
  // A folder deleted elsewhere (or a stale link) falls back to the top of the shelf.
  const current = requestedView.kind === 'folder' ? folderList.find((folder) => folder.id === requestedView.id) : undefined;
  const view: ShelfView = requestedView.kind === 'folder' && folders.data && !current ? { kind: 'root' } : requestedView;
  const commands = useShelfCommands({ entries, folders: folderList, view, setView });

  const here = view.kind === 'folder' ? view.id : null;
  const tiles = view.kind === 'all' ? [] : folderList.filter((folder) => folder.parentId === here);
  const books = view.kind === 'all' ? entries : entries.filter((entry) => entry.folderId === here);
  const isEmpty = shelf.data?.length === 0 && folderList.length === 0;

  return (
    <main className={styles.page}>
      {current && <Breadcrumbs folders={folderList} current={current} onSelect={setView} />}
      <header className={styles.header}>
        <div className={styles.title}>
          <h1 dir="auto">{view.kind === 'all' ? 'All books' : (current?.name ?? SHELF_ROOT_NAME)}</h1>
          {current && <CurrentFolderMenu folder={current} commands={commands} />}
        </div>
        <div className={styles.headerActions}>
          {!isEmpty && (
            <Button variant="ghost" busy={commands.creatingFolder} onClick={() => commands.newFolder(current ?? null)}>
              + New folder
            </Button>
          )}
          <Button variant="primary" onClick={() => setImporting(true)}>
            + Add a matn
          </Button>
        </div>
      </header>
      {shelf.isPending && <Spinner />}
      {shelf.isError && <ErrorMessage error={shelf.error} />}
      {commands.problem && (
        <div className={styles.problem}>
          <ErrorMessage error={commands.problem} />
          <Button variant="ghost" aria-label="Dismiss" onClick={commands.dismissProblem}>
            ×
          </Button>
        </div>
      )}
      {isEmpty && (
        <EmptyState title="Your shelf is empty">
          <p>Import a matn from al-Maktaba al-Shamela, or paste one in, and start annotating it like a book.</p>
          <Button variant="primary" onClick={() => setImporting(true)}>
            Add your first matn
          </Button>
        </EmptyState>
      )}
      {shelf.data && !isEmpty && (
        <ShelfDragAndDrop entries={entries} folders={folderList} onDrop={commands.drop}>
          <div className={styles.layout}>
            <aside className={styles.sidebar} aria-label="Folders">
              <h2>Folders</h2>
              <FolderList folders={folderList} view={view} counts={counts} onSelect={setView} />
            </aside>
            <div>
              {tiles.length > 0 && (
                <ul className={styles.tiles} aria-label="Folders here">
                  {tiles.map((folder) => (
                    <FolderTile
                      key={folder.id}
                      folder={folder}
                      bookCount={counts.total.get(folder.id) ?? 0}
                      onOpen={() => setView({ kind: 'folder', id: folder.id })}
                      commands={commands}
                    />
                  ))}
                </ul>
              )}
              {books.length > 0 && (
                <section className={styles.grid} aria-label="Books here">
                  {books.map((entry) => (
                    <BookCard
                      key={entry.id}
                      entry={entry}
                      location={view.kind === 'all' ? locationOf(entry, folderList) : undefined}
                      commands={commands}
                    />
                  ))}
                </section>
              )}
              {tiles.length === 0 && books.length === 0 && (
                <p className={styles.emptyFolder}>
                  {view.kind === 'folder'
                    ? 'This folder is empty. Drag books or folders onto it, or use a book’s ⋯ menu to move or copy it here.'
                    : 'No books here yet.'}
                </p>
              )}
              {folderList.length > 0 && view.kind !== 'all' && (
                <p className={styles.hint}>Drag books and folders onto a folder to move them. Hold Ctrl or Alt while dropping to copy a book.</p>
              )}
            </div>
          </div>
        </ShelfDragAndDrop>
      )}
      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        destination={current ? { folderId: current.id, name: current.name } : { folderId: null, name: SHELF_ROOT_NAME }}
      />
    </main>
  );
}

function CurrentFolderMenu({ folder, commands }: { folder: FolderDto; commands: ShelfCommands }) {
  const menu = useMenuState();
  return (
    <Menu
      label={`Actions for folder ${folder.name}`}
      state={menu}
      items={[
        { label: 'Rename…', onSelect: () => commands.renameFolder(folder) },
        { label: 'Move to…', onSelect: () => commands.moveTo({ kind: 'folder', folder }) },
        { label: 'Delete…', onSelect: () => commands.removeFolder(folder), danger: true },
      ]}
    />
  );
}

/** The path to the open folder; each step is also a place to drop things. */
function Breadcrumbs({ folders, current, onSelect }: { folders: FolderDto[]; current: FolderDto; onSelect: (view: ShelfView) => void }) {
  const ancestors = folderPath(folders, current.id).slice(0, -1);
  return (
    <nav aria-label="Folder path" className={styles.breadcrumbs}>
      <Crumb folderId={null} name={SHELF_ROOT_NAME} onSelect={() => onSelect({ kind: 'root' })} />
      {ancestors.map((folder) => (
        <span key={folder.id}>
          <span aria-hidden="true"> › </span>
          <Crumb folderId={folder.id} name={folder.name} onSelect={() => onSelect({ kind: 'folder', id: folder.id })} />
        </span>
      ))}
    </nav>
  );
}

function Crumb({ folderId, name, onSelect }: { folderId: string | null; name: string; onSelect: () => void }) {
  const target = useShelfDropTarget({ folderId, name }, 'breadcrumb');
  return (
    <button ref={target.setNodeRef} type="button" dir="auto" className={target.dropState === 'idle' ? '' : drop[target.dropState]} onClick={onSelect}>
      {name}
    </button>
  );
}

function locationOf(entry: ShelfEntryDto, folders: FolderDto[]): string {
  return entry.folderId ? pathLabel(folders, entry.folderId) : SHELF_ROOT_NAME;
}

function countByFolder(entries: ShelfEntryDto[], folders: FolderDto[]): FolderCounts {
  const direct = new Map<string, number>();
  for (const { folderId } of entries) if (folderId) direct.set(folderId, (direct.get(folderId) ?? 0) + 1);
  const total = new Map<string, number>();
  for (const folder of folders) {
    let sum = direct.get(folder.id) ?? 0;
    for (const id of descendantIds(folders, folder.id)) sum += direct.get(id) ?? 0;
    total.set(folder.id, sum);
  }
  return { all: entries.length, total };
}
