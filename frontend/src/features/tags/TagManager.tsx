import { Button } from '../../shared/ui/Button';
import { useDialogs } from '../../shared/ui/dialogs/dialogsContext';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useDeleteTag, useRenameTag, useTags } from './hooks';
import styles from './TagManager.module.css';

interface TagManagerProps {
  activeTagId?: string;
  onSelect: (tagId: string | undefined) => void;
}

/** The tag index in the notes sidebar: filter by a tag, rename it or delete it. */
export function TagManager({ activeTagId, onSelect }: TagManagerProps) {
  const tags = useTags();
  const rename = useRenameTag();
  const remove = useDeleteTag();
  const dialogs = useDialogs();

  const promptRename = async (id: string, current: string) => {
    const name = await dialogs.prompt({ title: 'Rename tag', label: 'Tag name', defaultValue: current, confirmLabel: 'Rename' });
    if (name && name !== current) rename.mutate({ id, name });
  };

  const confirmDelete = async (id: string, name: string) => {
    const confirmed = await dialogs.confirm({
      title: 'Delete tag',
      message: `Delete the tag "${name}"? Notes keep their text.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    if (activeTagId === id) onSelect(undefined);
    remove.mutate(id);
  };

  if (!tags.data?.length) return <p className={styles.empty}>Tags you add to notes appear here.</p>;

  return (
    <div>
      {(rename.isError || remove.isError) && <ErrorMessage error={rename.error ?? remove.error} />}
      <ul className={styles.list}>
        {tags.data.map((tag) => (
          <li key={tag.id} className={tag.id === activeTagId ? styles.active : undefined}>
            <button type="button" className={styles.name} aria-pressed={tag.id === activeTagId} onClick={() => onSelect(tag.id === activeTagId ? undefined : tag.id)}>
              <span dir="auto">{tag.name}</span> <span className={styles.count}>{tag.annotationCount}</span>
            </button>
            <Button variant="ghost" aria-label={`Rename tag ${tag.name}`} onClick={() => promptRename(tag.id, tag.name)}>
              ✎
            </Button>
            <Button variant="ghost" aria-label={`Delete tag ${tag.name}`} onClick={() => confirmDelete(tag.id, tag.name)}>
              🗑
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
