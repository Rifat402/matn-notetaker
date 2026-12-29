/** A file name from a notebook's title, on one line, without the characters file systems refuse. */
export function fileNameFor(title: string): string {
  return title.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'notebook';
}
