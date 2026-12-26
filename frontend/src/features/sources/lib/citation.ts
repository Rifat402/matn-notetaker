import { HADITH_COLLECTION_NAMES, type SourceItemDto } from '@matn/contracts';

/** How a chosen ayah or hadith is written into a note, as students cite them. */
export function formatCitation(item: SourceItemDto): string {
  if (item.kind === 'ayah') return `﴿${item.text}﴾ [${item.surahName}: ${item.ayah}]`;
  return `«${item.text}» (${HADITH_COLLECTION_NAMES[item.collection].ar}، ${item.label})`;
}

/** A short name for the item in the list: "البقرة ٢:٢٥٥"-style, in Western digits. */
export function formatReference(item: SourceItemDto): string {
  if (item.kind === 'ayah') return `${item.surahName} ${item.surah}:${item.ayah}`;
  return `${HADITH_COLLECTION_NAMES[item.collection].ar} ${item.label}`;
}
