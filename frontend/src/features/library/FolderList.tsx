import type { FolderDto } from '@matn/contracts';
import { useState, type ReactNode } from 'react';
import drop from './dropTarget.module.css';
import styles from './FolderList.module.css';
import { buildFolderTree, folderPath, type FolderNode } from './lib/folderTree';
import { useShelfDraggable, useShelfDropTarget } from './shelfDnd';
import { SHELF_ROOT_NAME } from './useShelfCommands';
import type { ShelfView } from './useShelfView';

export interface FolderCounts {
  all: number;
  /** Books in each folder, its subfolders included. */
  total: Map<string, number>;
}

interface FolderListProps {
  folders: FolderDto[];
  view: ShelfView;
  counts: FolderCounts;
  onSelect: (view: ShelfView) => void;
}

/**
 * The folder tree beside the shelf: open a folder, drop books and folders on
 * one, or drag a folder to another place in the tree.
 */
export function FolderList({ folders, view, counts, onSelect }: FolderListProps) {
  // Folders the student unfolded or folded by hand; otherwise the open folder and its ancestors are unfolded,
  // so the student can always see where they are.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const openPath = new Set(view.kind === 'folder' ? folderPath(folders, view.id).map((folder) => folder.id) : []);
  const isExpanded = (id: string) => expanded.has(id) || (openPath.has(id) && !collapsed.has(id));

  const toggle = (id: string) => {
    const open = isExpanded(id);
    setExpanded((current) => withMember(current, id, !open));
    setCollapsed((current) => withMember(current, id, open));
  };

  const renderNode = (node: FolderNode): ReactNode => {
    const open = node.children.length > 0 && isExpanded(node.folder.id);
    return (
      <li key={node.folder.id}>
        <FolderRow
          folder={node.folder}
          count={counts.total.get(node.folder.id) ?? 0}
          active={view.kind === 'folder' && view.id === node.folder.id}
          onSelect={() => onSelect({ kind: 'folder', id: node.folder.id })}
          toggle={
            node.children.length > 0 ? (
              <button
                type="button"
                className={styles.toggle}
                aria-expanded={open}
                aria-label={`${open ? 'Collapse' : 'Expand'} ${node.folder.name}`}
                onClick={() => toggle(node.folder.id)}
              >
                {open ? '▾' : '▸'}
              </button>
            ) : (
              <span className={styles.toggle} aria-hidden="true" />
            )
          }
        />
        {open && <ul className={styles.children}>{node.children.map(renderNode)}</ul>}
      </li>
    );
  };

  return (
    <ul className={styles.list}>
      <li>
        <RootRow count={counts.all} active={view.kind === 'root'} onSelect={() => onSelect({ kind: 'root' })} />
        {folders.length > 0 && <ul className={styles.children}>{buildFolderTree(folders).map(renderNode)}</ul>}
      </li>
      <li className={styles.separated}>
        <div className={`${styles.row} ${view.kind === 'all' ? styles.active : ''}`}>
          <span className={styles.toggle} aria-hidden="true" />
          <button type="button" className={styles.name} aria-pressed={view.kind === 'all'} onClick={() => onSelect({ kind: 'all' })}>
            <span className={styles.icon} aria-hidden="true">
              📚
            </span>
            <span dir="auto">All books</span> <span className={styles.count}>{counts.all}</span>
          </button>
        </div>
      </li>
    </ul>
  );
}

/** The top of the shelf: dropping here takes a book or folder out of every folder. */
function RootRow({ count, active, onSelect }: { count: number; active: boolean; onSelect: () => void }) {
  const target = useShelfDropTarget({ folderId: null, name: SHELF_ROOT_NAME }, 'tree');
  return (
    <div ref={target.setNodeRef} className={`${styles.row} ${active ? styles.active : ''} ${target.dropState === 'idle' ? '' : drop[target.dropState]}`}>
      <span className={styles.toggle} aria-hidden="true" />
      <button type="button" className={styles.name} aria-pressed={active} onClick={onSelect}>
        <span className={styles.icon} aria-hidden="true">
          🏠
        </span>
        <span dir="auto">{SHELF_ROOT_NAME}</span> <span className={styles.count}>{count}</span>
      </button>
    </div>
  );
}

interface FolderRowProps {
  folder: FolderDto;
  count: number;
  active: boolean;
  onSelect: () => void;
  toggle: ReactNode;
}

function FolderRow({ folder, count, active, onSelect, toggle }: FolderRowProps) {
  const target = useShelfDropTarget({ folderId: folder.id, name: folder.name }, 'tree');
  const draggable = useShelfDraggable({ kind: 'folder', folder }, 'tree');
  return (
    <div
      ref={(node) => {
        target.setNodeRef(node);
        draggable.setNodeRef(node);
      }}
      className={`${styles.row} ${active ? styles.active : ''} ${target.dropState === 'idle' ? '' : drop[target.dropState]} ${draggable.isDragging ? drop.dragging : ''}`}
      {...draggable.listeners}
    >
      {toggle}
      <button type="button" className={styles.name} aria-pressed={active} onClick={onSelect}>
        <span className={styles.icon} aria-hidden="true">
          {active ? '📂' : '📁'}
        </span>
        <span dir="auto">{folder.name}</span> <span className={styles.count}>{count}</span>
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
