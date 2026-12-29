import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useDialogs } from '../../shared/ui/dialogs/dialogsContext';
import { useCreateNotebook } from '../notebooks/hooks';
import { useAddShelfEntry, useCreateFolder, useDeleteFolder, useMoveShelfEntry, useRemoveShelfEntry, useUpdateFolder } from './hooks';
import { buildFolderTree, descendantIds, flattenTree } from './lib/folderTree';
import { planDrop, type DragItem, type DropPlan, type DropTarget } from './lib/shelfDrop';
import type { ShelfView } from './useShelfView';

export const SHELF_ROOT_NAME = 'My shelf';
const ROOT_VALUE = '';

interface ShelfCommandsArgs {
  entries: ShelfEntryDto[];
  folders: FolderDto[];
  view: ShelfView;
  setView: (view: ShelfView) => void;
}

/**
 * Everything that changes the shelf's layout, for both dragging and the ⋯
 * menus: one place applies the rules (planDrop) and reports what went wrong.
 */
export function useShelfCommands({ entries, folders, view, setView }: ShelfCommandsArgs) {
  const dialogs = useDialogs();
  const moveEntry = useMoveShelfEntry();
  const copyEntry = useAddShelfEntry();
  const removeEntry = useRemoveShelfEntry();
  const createFolder = useCreateFolder();
  const updateFolder = useUpdateFolder();
  const deleteFolder = useDeleteFolder();
  const createNotebook = useCreateNotebook();
  const navigate = useNavigate();
  const [refusal, setRefusal] = useState<Error | null>(null);

  const mutations = [moveEntry, copyEntry, removeEntry, createFolder, updateFolder, deleteFolder, createNotebook];
  /** Why the last change did not happen: refused by the rules, or by the server. */
  const problem: Error | null = refusal ?? mutations.find((mutation) => mutation.isError)?.error ?? null;
  const clear = () => {
    setRefusal(null);
    for (const mutation of mutations) mutation.reset();
  };

  const perform = (plan: DropPlan) => {
    clear();
    if (plan.kind === 'refused') setRefusal(new Error(plan.reason));
    else if (plan.kind === 'move-entry') moveEntry.mutate({ entryId: plan.entryId, folderId: plan.folderId });
    else if (plan.kind === 'copy-entry') copyEntry.mutate({ bookId: plan.bookId, folderId: plan.folderId });
    else if (plan.kind === 'move-folder') updateFolder.mutate({ id: plan.folderId, parentId: plan.parentId });
  };

  const drop = (item: DragItem, target: DropTarget, copy: boolean) => perform(planDrop(item, target, copy, { entries, folders }));

  const targetOf = (folderId: string | null): DropTarget => ({
    folderId,
    name: folderId ? (folders.find((folder) => folder.id === folderId)?.name ?? 'that folder') : SHELF_ROOT_NAME,
  });

  /** Asks where to put an item, offering only the places it can go. */
  const sendTo = async (item: DragItem, copy: boolean) => {
    const name = item.kind === 'entry' ? item.entry.book.title : item.folder.name;
    const allowed = (folderId: string | null) => {
      const kind = planDrop(item, targetOf(folderId), copy, { entries, folders }).kind;
      return kind !== 'refused' && kind !== 'none';
    };
    const options = [
      { value: ROOT_VALUE, label: `${SHELF_ROOT_NAME} (top level)`, disabled: !allowed(null) },
      ...flattenTree(buildFolderTree(folders)).map(({ folder, depth }) => ({
        value: folder.id,
        label: `${'\u00a0\u00a0\u00a0'.repeat(depth + 1)}${folder.name}`,
        disabled: !allowed(folder.id),
      })),
    ];
    if (!options.some((option) => !option.disabled)) {
      setRefusal(new Error(`There is nowhere else to ${copy ? 'copy' : 'move'} "${name}"`));
      return;
    }
    const chosen = await dialogs.choose({
      title: `${copy ? 'Copy' : 'Move'} "${name}"`,
      label: copy ? 'Also put it in' : 'Move it to',
      options,
      confirmLabel: copy ? 'Copy' : 'Move',
    });
    if (chosen !== null) drop(item, targetOf(chosen || null), copy);
  };

  const newFolder = async (parent: FolderDto | null) => {
    const name = await dialogs.prompt({
      title: parent ? `New folder inside "${parent.name}"` : 'New folder',
      label: 'Folder name',
      confirmLabel: 'Create',
    });
    if (!name) return;
    clear();
    createFolder.mutate({ name, parentId: parent?.id ?? null });
  };

  /** A new notebook in the folder being looked at (or the top of the shelf), opened for writing. */
  const newNotebook = async (folder: FolderDto | null) => {
    const title = await dialogs.prompt({
      title: folder ? `New notebook in "${folder.name}"` : 'New notebook',
      label: 'Title',
      confirmLabel: 'Create',
    });
    if (!title?.trim()) return;
    clear();
    createNotebook.mutate(
      { title: title.trim(), folderId: folder?.id ?? null },
      { onSuccess: (notebook) => navigate(`/notebooks/${notebook.id}`) },
    );
  };

  const renameFolder = async (folder: FolderDto) => {
    const name = await dialogs.prompt({ title: 'Rename folder', label: 'Folder name', defaultValue: folder.name, confirmLabel: 'Rename' });
    if (!name || name === folder.name) return;
    clear();
    updateFolder.mutate({ id: folder.id, name });
  };

  const removeFolder = async (folder: FolderDto) => {
    const nested = descendantIds(folders, folder.id);
    const inside = nested.size === 0 ? '' : nested.size === 1 ? ' and the folder inside it' : ` and the ${nested.size} folders inside it`;
    const confirmed = await dialogs.confirm({
      title: 'Delete folder',
      message: `Delete the folder "${folder.name}"${inside}? The books in it go back to ${SHELF_ROOT_NAME}, unless they are also in another folder.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    // Leave the folder first if it is open (or holds the open one): once it is gone, nothing on screen is left to do it.
    if (view.kind === 'folder' && (view.id === folder.id || nested.has(view.id))) {
      setView(folder.parentId ? { kind: 'folder', id: folder.parentId } : { kind: 'root' });
    }
    clear();
    deleteFolder.mutate(folder.id);
  };

  const removeCopy = async (entry: ShelfEntryDto) => {
    const copies = entries.filter((other) => other.book.id === entry.book.id).length;
    const place = targetOf(entry.folderId).name;
    // A notebook lives only on the shelf: taking away its last place deletes it, and the server does so.
    const deletesNotebook = entry.book.source === 'notebook' && copies === 1;
    const kind = entry.book.source === 'notebook' ? 'notebook' : 'book';
    const confirmed = await dialogs.confirm(
      deletesNotebook
        ? {
            title: 'Delete notebook',
            message: `"${entry.book.title}" is in no other place on your shelf, so removing it deletes the notebook and everything written in it.`,
            confirmLabel: 'Delete',
            danger: true,
          }
        : {
            title: `Remove ${kind}`,
            message:
              copies > 1
                ? `Take "${entry.book.title}" out of ${place}? It stays in its other ${copies === 2 ? 'place' : `${copies - 1} places`} on your shelf.`
                : `Take "${entry.book.title}" off your shelf? Your notes on it are kept.`,
            confirmLabel: 'Remove',
            danger: true,
          },
    );
    if (!confirmed) return;
    clear();
    removeEntry.mutate(entry.id);
  };

  return {
    drop,
    moveTo: (item: DragItem) => sendTo(item, false),
    copyTo: (item: DragItem) => sendTo(item, true),
    newFolder,
    newNotebook,
    renameFolder,
    removeFolder,
    removeCopy,
    problem,
    dismissProblem: clear,
    creatingFolder: createFolder.isPending,
    creatingNotebook: createNotebook.isPending,
  };
}

export type ShelfCommands = ReturnType<typeof useShelfCommands>;
