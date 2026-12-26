import type { FolderDto } from '@matn/contracts';

export interface FolderNode<T extends FolderDto = FolderDto> {
  folder: T;
  depth: number;
  children: FolderNode<T>[];
}

/** Folders as a tree, siblings in the server's (alphabetical) order. A folder whose parent is missing goes to the top. */
export function buildFolderTree<T extends FolderDto>(folders: readonly T[]): FolderNode<T>[] {
  const ids = new Set(folders.map((folder) => folder.id));
  const byParent = new Map<string | null, T[]>();
  for (const folder of folders) {
    const parent = folder.parentId && ids.has(folder.parentId) ? folder.parentId : null;
    byParent.set(parent, [...(byParent.get(parent) ?? []), folder]);
  }
  const grow = (parentId: string | null, depth: number, seen: Set<string>): FolderNode<T>[] =>
    (byParent.get(parentId) ?? [])
      .filter((folder) => !seen.has(folder.id))
      .map((folder) => {
        const branch = new Set(seen).add(folder.id);
        return { folder, depth, children: grow(folder.id, depth + 1, branch) };
      });
  return grow(null, 0, new Set());
}

/** Every node, parents before their children: the order of an outline. */
export function flattenTree<T extends FolderDto>(nodes: readonly FolderNode<T>[]): FolderNode<T>[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
}

/** The folder and its ancestors, outermost first. */
export function folderPath<T extends FolderDto>(folders: readonly T[], folderId: string): T[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const path: T[] = [];
  for (let current = byId.get(folderId); current && !path.includes(current); current = current.parentId ? byId.get(current.parentId) : undefined) {
    path.unshift(current);
  }
  return path;
}

/** The ids of a folder's subfolders at every depth, not counting the folder itself. */
export function descendantIds(folders: readonly FolderDto[], folderId: string): Set<string> {
  const found = new Set<string>();
  const queue = [folderId];
  while (queue.length > 0) {
    const parent = queue.shift();
    for (const folder of folders) {
      if (folder.parentId === parent && !found.has(folder.id) && folder.id !== folderId) {
        found.add(folder.id);
        queue.push(folder.id);
      }
    }
  }
  return found;
}

/** "Fiqh › Hanbali": how a folder is named where the tree is not visible. */
export function pathLabel(folders: readonly FolderDto[], folderId: string): string {
  return folderPath(folders, folderId)
    .map((folder) => folder.name)
    .join(' › ');
}
