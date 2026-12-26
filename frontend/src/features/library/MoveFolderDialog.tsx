import type { FolderDto } from '@matn/contracts';
import { useState, type FormEvent } from 'react';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useUpdateFolder } from './hooks';
import { buildFolderTree, descendantIds, flattenTree } from './lib/folderTree';

const TOP_LEVEL = '';

interface MoveFolderDialogProps {
  folder: FolderDto | undefined;
  folders: FolderDto[];
  onClose: () => void;
}

/** Moves a folder under another one, or to the top level. Its own subfolders are not offered. */
export function MoveFolderDialog({ folder, folders, onClose }: MoveFolderDialogProps) {
  return (
    <Dialog open={folder !== undefined} title={folder ? `Move "${folder.name}"` : 'Move folder'} onClose={onClose}>
      {folder && <MoveFolderForm key={folder.id} folder={folder} folders={folders} onDone={onClose} />}
    </Dialog>
  );
}

function MoveFolderForm({ folder, folders, onDone }: { folder: FolderDto; folders: FolderDto[]; onDone: () => void }) {
  const update = useUpdateFolder();
  const [destination, setDestination] = useState(folder.parentId ?? TOP_LEVEL);
  const excluded = descendantIds(folders, folder.id).add(folder.id);
  const options = flattenTree(buildFolderTree(folders)).filter((node) => !excluded.has(node.folder.id));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parentId = destination || null;
    if (parentId === folder.parentId) return onDone();
    update.mutate({ id: folder.id, parentId }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit}>
      <Field label="Put it inside" htmlFor="move-folder-destination">
        <select id="move-folder-destination" value={destination} onChange={(event) => setDestination(event.target.value)}>
          <option value={TOP_LEVEL}>Top level (no parent folder)</option>
          {options.map(({ folder: option, depth }) => (
            <option key={option.id} value={option.id}>
              {'\u00a0\u00a0'.repeat(depth)}
              {option.name}
            </option>
          ))}
        </select>
      </Field>
      {update.isError && <ErrorMessage error={update.error} />}
      <Button type="submit" variant="primary" busy={update.isPending}>
        Move
      </Button>
    </form>
  );
}
