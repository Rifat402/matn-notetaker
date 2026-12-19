import type { TagDto } from '@matn/contracts';
import { useState, type FormEvent } from 'react';
import { useCreateTag, useTags } from './hooks';
import styles from './TagPicker.module.css';

interface TagPickerProps {
  selected: TagDto[];
  onChange: (tagIds: string[]) => void;
}

/** Chips for the note's tags, plus a box that picks an existing tag or creates a new one. */
export function TagPicker({ selected, onChange }: TagPickerProps) {
  const tags = useTags();
  const createTag = useCreateTag();
  const [draft, setDraft] = useState('');
  const selectedIds = selected.map((tag) => tag.id);
  const listId = `tag-options-${selectedIds.join('-') || 'none'}`;

  const remove = (tagId: string) => onChange(selectedIds.filter((id) => id !== tagId));

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const name = draft.trim();
    if (!name) return;
    const existing = tags.data?.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
    const tag = existing ?? (await createTag.mutateAsync(name));
    if (!selectedIds.includes(tag.id)) onChange([...selectedIds, tag.id]);
    setDraft('');
  };

  return (
    <div className={styles.picker}>
      <ul className={styles.chips} aria-label="Tags">
        {selected.map((tag) => (
          <li key={tag.id} className={styles.chip}>
            <span dir="auto">{tag.name}</span>
            <button type="button" aria-label={`Remove tag ${tag.name}`} onClick={() => remove(tag.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className={styles.add}>
        <input
          aria-label="Add a tag"
          placeholder="+ tag"
          list={listId}
          dir="auto"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <datalist id={listId}>
          {tags.data
            ?.filter((tag) => !selectedIds.includes(tag.id))
            .map((tag) => <option key={tag.id} value={tag.name} />)}
        </datalist>
      </form>
    </div>
  );
}
