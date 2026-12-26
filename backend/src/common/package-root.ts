import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The backend package root, found from this file whether it runs from src/ or dist/. */
function findPackageRoot(start: string): string {
  let current = start;
  while (!existsSync(join(current, 'package.json'))) {
    const parent = dirname(current);
    if (parent === current) throw new Error(`No package.json above ${start}`);
    current = parent;
  }
  return current;
}

export const PACKAGE_ROOT = findPackageRoot(import.meta.dirname);
