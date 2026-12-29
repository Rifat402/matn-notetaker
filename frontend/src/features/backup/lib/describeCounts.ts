import type { BackupCounts } from '@matn/contracts';

/** Each kind of thing a backup holds, in the order the student meets them, with how to name one and many. */
export const COUNT_KINDS: ReadonlyArray<{ key: keyof BackupCounts; label: string; one: string; many: string }> = [
  { key: 'folders', label: 'Folders', one: 'folder', many: 'folders' },
  { key: 'books', label: 'Books', one: 'book', many: 'books' },
  { key: 'notebooks', label: 'Notebooks', one: 'notebook', many: 'notebooks' },
  { key: 'marks', label: 'Highlights, notes and drawings', one: 'highlight, note or drawing', many: 'highlights, notes and drawings' },
  { key: 'tags', label: 'Tags', one: 'tag', many: 'tags' },
  { key: 'cards', label: 'Revision cards', one: 'revision card', many: 'revision cards' },
];

/** What is still missing from the account: the file's contents less what is here already. */
export function countsToAdd(inFile: BackupCounts, alreadyHere: BackupCounts): BackupCounts {
  const missing = { ...inFile };
  for (const { key } of COUNT_KINDS) missing[key] = Math.max(0, inFile[key] - alreadyHere[key]);
  return missing;
}

export const totalOf = (counts: BackupCounts) => COUNT_KINDS.reduce((sum, { key }) => sum + counts[key], 0);

/** "2 folders, 1 book and 3 revision cards", leaving out what there is none of. */
export function describeCounts(counts: BackupCounts): string {
  const parts = COUNT_KINDS.filter(({ key }) => counts[key] > 0).map(({ key, one, many }) => `${counts[key]} ${counts[key] === 1 ? one : many}`);
  if (parts.length <= 1) return parts[0] ?? 'nothing';
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}
