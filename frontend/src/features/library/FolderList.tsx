import type { FolderDto } from '@matn/contracts';
import { useState, type ReactNode } from 'react';
import { Button } from '../../shared/ui/Button';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import styles from './FolderList.module.css';
import { useCreateFolder } from './hooks';
import { buildFolderTree, folderPath, type FolderNode } from './lib/folderTree';

/** Which books the shelf shows: all of them, those in no folder, or one folder's. */
export type FolderView = { kind: 'all' } | { kind: 'loose' } | { kind: 'folder'; id: string };

export interface FolderCounts {
  all: number;
  loose: number;
  /** Books in each folder, its subfolders included. */
  total: Map<string, number>;
}

interface FolderListProps {
  folders: FolderDto[];
  view: FolderView;
  counts: FolderCounts;
  onSelect: (view: FolderView) => void;
}

/** The folder tree beside the shelf: open a folder to see what is in it, or start a new top-level folder. */
export function FolderList({ folders, view, counts, onSelect }: FolderListProps) {
  const create = useCreateFolder();
  // Folders the student unfolded or folded by hand; otherwise the open folder and its ancestors are unfolded,
  // so the student can always see where they are.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const tree = buildFolderTree(folders);
  const openPath = new Set(view.kind === 'folder' ? folderPath(folders, view.id).map((folder) => folder.id) : []);
  const isExpanded = (id: string) => expanded.has(id) || (openPath.has(id) && !collapsed.has(id));

  const toggle = (id: string) => {
    const open = isExpanded(id);
    setExpanded((current) => withMember(current, id, !open));
    setCollapsed((current) => withMember(current, id, open));
  };

  const promptCreate = () => {
    const name = window.prompt('New folder name')?.trim();
    if (name) create.mutate({ name, parentId: null }, { onSuccess: (folder) => onSelect({ kind: 'folder', id: folder.id }) });
  };

  const renderNode = (node: FolderNode): ReactNode => {
    const { folder, children } = node;
    const open = children.length > 0 && isExpanded(folder.id);
    return (
      <li key={folder.id}>
        <Row
          label={folder.name}
          count={counts.total.get(folder.id) ?? 0}
          active={view.kind === 'folder' && view.id === folder.id}
          onClick={() => onSelect({ kind: 'folder', id: folder.id })}
          toggle={
            children.length > 0 ? (
              <button type="button" className={styles.toggle} aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${folder.name}`} onClick={() => toggle(folder.id)}>
                {open ? '▾' : '▸'}
              </button>
            ) : (
              <span className={styles.toggle} aria-hidden="true" />
            )
          }
        />
        {open && <ul className={styles.children}>{children.map(renderNode)}</ul>}
      </li>
    );
  };

  return (
    <div>
      {create.error && <ErrorMessage error={create.error} />}
      <ul className={styles.list}>
        <li>
          <Row label="All books" count={counts.all} active={view.kind === 'all'} onClick={() => onSelect({ kind: 'all' })} />
        </li>
        {tree.map(renderNode)}
        {folders.length > 0 && (
          <li>
            <Row label="Not in a folder" count={counts.loose} active={view.kind === 'loose'} onClick={() => onSelect({ kind: 'loose' })} />
          </li>
        )}
      </ul>
      <Button variant="ghost" className={styles.add} busy={create.isPending} onClick={promptCreate}>
        + New folder
      </Button>
    </div>
  );
}

interface RowProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  toggle?: ReactNode;
}

function Row({ label, count, active, onClick, toggle }: RowProps) {
  return (
    <div className={`${styles.row} ${active ? styles.active : ''}`}>
      {toggle}
      <button type="button" className={styles.name} aria-pressed={active} onClick={onClick}>
        <span className={styles.icon} aria-hidden="true">
          {active ? '📂' : '📁'}
        </span>
        <span dir="auto">{label}</span> <span className={styles.count}>{count}</span>
      </button>
    </div>
  );
}

function withMember(set: ReadonlySet<string>, id: string, present: boolean): ReadonlySet<string> {
  const next = new Set(set);
  if (present) next.add(id);
  else next.delete(id);
  return next;
}
