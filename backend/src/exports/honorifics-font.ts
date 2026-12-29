import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PACKAGE_ROOT } from '../common/package-root.js';

/** The family name the PDF styles put first, so the honorifics come from it and everything else from Amiri. */
export const HONORIFICS_FAMILY = "'Matn Honorifics'";

let fontFace: string | undefined;

/**
 * The @font-face for the Arabic honorific characters (﵁ ﵀ ﷾ …), which Amiri
 * lacks: a small part of Noto Naskh Arabic kept in data/fonts. It is written
 * into the page itself because the renderer loads nothing from outside it.
 */
export function honorificsFontFace(): string {
  fontFace ??= `@font-face { font-family: ${HONORIFICS_FAMILY}; src: url(data:font/woff2;base64,${readFileSync(
    join(PACKAGE_ROOT, 'data', 'fonts', 'matn-honorifics.woff2'),
  ).toString('base64')}) format('woff2'); unicode-range: U+FD40-FD4F, U+FDCF, U+FDFE-FDFF; }`;
  return fontFace;
}
