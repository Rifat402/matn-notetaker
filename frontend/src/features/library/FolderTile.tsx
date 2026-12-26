import type { FolderDto } from '@matn/contracts';
import { Menu } from '../../shared/ui/Menu';
import { useMenuState } from '../../shared/ui/useMenuState';
import drop from './dropTarget.module.css';
import styles from './FolderTile.module.css';
import { useShelfDraggable, useShelfDropTarget } from './shelfDnd';
import type { ShelfCommands } from './useShelfCommands';

interface FolderTileProps {
  folder: FolderDto;
  bookCount: number;
  onOpen: () => void;
  commands: ShelfCommands;
}

/** A folder in the shelf's main area: click to open, drop books or folders on it, drag it into another. */
export function FolderTile({ folder, bookCount, onOpen, commands }: FolderTileProps) {
  const menu = useMenuState();
  const draggable = useShelfDraggable({ kind: 'folder', folder }, 'tile');
  const target = useShelfDropTarget({ folderId: folder.id, name: folder.name }, 'tile');
  const dropClass = target.dropState === 'idle' ? '' : drop[target.dropState];

  return (
    <li
      ref={(node) => {
        draggable.setNodeRef(node);
        target.setNodeRef(node);
      }}
      className={`${styles.tile} ${dropClass} ${draggable.isDragging ? drop.dragging : ''}`}
      onContextMenu={menu.openFromContextMenu}
      {...draggable.listeners}
    >
      <button type="button" className={styles.open} onClick={onOpen} aria-label={`Open folder ${folder.name}`}>
        <span className={styles.icon} aria-hidden="true">
          📁
        </span>
        <span className={styles.name} dir="auto">
          {folder.name}
        </span>
        <span className={styles.count}>{bookCount === 1 ? '1 book' : `${bookCount} books`}</span>
      </button>
      <Menu
        label={`Actions for folder ${folder.name}`}
        state={menu}
        items={[
          { label: 'Open', onSelect: onOpen },
          { label: 'Rename…', onSelect: () => commands.renameFolder(folder) },
          { label: 'Move to…', onSelect: () => commands.moveTo({ kind: 'folder', folder }) },
          { label: 'Delete…', onSelect: () => commands.removeFolder(folder), danger: true },
        ]}
      />
    </li>
  );
}
