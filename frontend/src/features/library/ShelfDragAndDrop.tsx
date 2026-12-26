import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { useEffect, useState, type ReactNode } from 'react';
import { dragItemName, type DragItem, type DropTarget } from './lib/shelfDrop';
import { ShelfDragContext, type DragData, type DropData } from './shelfDnd';
import styles from './ShelfDragAndDrop.module.css';

interface ShelfDragAndDropProps {
  entries: readonly ShelfEntryDto[];
  folders: readonly FolderDto[];
  onDrop: (item: DragItem, target: DropTarget, copy: boolean) => void;
  children: ReactNode;
}

const itemOf = (data: unknown) => (data as DragData | undefined)?.item;
const targetOf = (data: unknown) => (data as DropData | undefined)?.target;

/** Spoken by screen readers as the drag goes, naming books and folders rather than ids. */
const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${nameOf(active.data.current)}.`,
  onDragOver: ({ active, over }) =>
    over ? `${nameOf(active.data.current)} is over ${targetOf(over.data.current)?.name}.` : `${nameOf(active.data.current)} is not over a folder.`,
  onDragEnd: ({ active, over }) =>
    over ? `${nameOf(active.data.current)} was dropped on ${targetOf(over.data.current)?.name}.` : `${nameOf(active.data.current)} was put back.`,
  onDragCancel: ({ active }) => `Dragging was cancelled. ${nameOf(active.data.current)} was put back.`,
};

function nameOf(data: unknown): string {
  const item = itemOf(data);
  return item ? dragItemName(item) : 'The item';
}

/**
 * Drag books and folders onto folders, as in a file manager. A mouse drags
 * after moving a few pixels, so clicks still open things; a finger drags
 * after a short press, so the page still scrolls. Holding Ctrl or Alt when
 * dropping a book copies it instead of moving it.
 */
export function ShelfDragAndDrop({ entries, folders, onDrop, children }: ShelfDragAndDropProps) {
  const [dragging, setDragging] = useState<DragItem | null>(null);
  const copy = useCopyModifier(dragging !== null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const onDragStart = ({ active }: DragStartEvent) => setDragging(itemOf(active.data.current) ?? null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    suppressNextClick();
    const item = itemOf(active.data.current);
    const target = targetOf(over?.data.current);
    if (item && target) onDrop(item, target, copy);
  };

  return (
    <ShelfDragContext.Provider value={{ entries, folders, copy }}>
      <DndContext
        sensors={sensors}
        // The folder under the pointer, as in a file manager, not whichever one the dragged card overlaps most.
        collisionDetection={pointerWithin}
        accessibility={{ announcements }}
        onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        {children}
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className={styles.preview}>
              <span aria-hidden="true">{dragging.kind === 'folder' ? '📁' : '📕'}</span>
              <span dir="auto">{dragItemName(dragging)}</span>
              {copy && dragging.kind === 'entry' && <span className={styles.copy}>+ Copy</span>}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </ShelfDragContext.Provider>
  );
}

/** Whether Ctrl, Alt or ⌘ is held during a drag: copy instead of move, as file managers do. */
function useCopyModifier(active: boolean): boolean {
  const [copy, setCopy] = useState(false);
  useEffect(() => {
    if (!active) return;
    const update = (event: KeyboardEvent | MouseEvent) => setCopy(event.ctrlKey || event.altKey || event.metaKey);
    window.addEventListener('keydown', update);
    window.addEventListener('keyup', update);
    window.addEventListener('mousemove', update);
    return () => {
      window.removeEventListener('keydown', update);
      window.removeEventListener('keyup', update);
      window.removeEventListener('mousemove', update);
    };
  }, [active]);
  // A key still marked as held from an earlier drag does not count.
  return active && copy;
}

/** A drag that ends where it began would otherwise "click" the book link under it and open the book. */
function suppressNextClick() {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
}
