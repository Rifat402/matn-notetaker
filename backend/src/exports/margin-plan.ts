export type MarginSide = 'left' | 'right';

/** One note as the measuring draft laid it out, in CSS px. */
export interface MeasuredNote {
  id: string;
  /** Top of the line where the note's passage starts. */
  top: number;
  /** Horizontal position where the passage starts. */
  x: number;
  /** Height of the note set at margin width. */
  height: number;
}

export interface MarginPlanOptions {
  /** The middle of the text column: passages starting right of it are nearer the right margin. */
  columnCenter: number;
  /** Space kept between two notes stacked on one side. */
  gap: number;
  /** How much nearer its line a note must sit on the far side before it moves there. */
  switchThreshold: number;
  /** Anchors closer than this vertically are on the same line. */
  sameLineTolerance: number;
}

/** A margin block: notes whose passages start on one line and go to one side, in reading order. */
export interface MarginGroup {
  side: MarginSide;
  ids: string[];
}

/**
 * Chooses a side for each note, as a student would: the margin nearer the
 * passage, unless notes already written there would push it well below its
 * line and the other margin has room higher up. It only picks sides; the
 * print engine places the notes, which is what keeps them from overlapping.
 *
 * Returns the margin blocks keyed by their first note, which is where each
 * block is anchored in the text. Notes must be given in reading order.
 */
export function planMargins(notes: readonly MeasuredNote[], options: MarginPlanOptions): Map<string, MarginGroup> {
  const nextFree: Record<MarginSide, number> = { left: Number.NEGATIVE_INFINITY, right: Number.NEGATIVE_INFINITY };
  const groups = new Map<string, MarginGroup>();
  let line: { top: number; groups: Partial<Record<MarginSide, MarginGroup>> } | null = null;

  for (const note of notes) {
    const nearer: MarginSide = note.x >= options.columnCenter ? 'right' : 'left';
    const farther: MarginSide = nearer === 'right' ? 'left' : 'right';
    const drop = (side: MarginSide) => Math.max(note.top, nextFree[side]) - note.top;
    const side = drop(nearer) - drop(farther) > options.switchThreshold ? farther : nearer;
    nextFree[side] = Math.max(note.top, nextFree[side]) + note.height + options.gap;

    if (!line || Math.abs(note.top - line.top) > options.sameLineTolerance) line = { top: note.top, groups: {} };
    const group = line.groups[side];
    if (group) group.ids.push(note.id);
    else {
      const created = { side, ids: [note.id] };
      line.groups[side] = created;
      groups.set(note.id, created);
    }
  }
  return groups;
}
