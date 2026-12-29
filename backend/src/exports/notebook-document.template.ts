import { renderNotebookMarkdown } from '@matn/contracts';
import { escapeHtml } from './html.js';
import { HONORIFICS_FAMILY, honorificsFontFace } from './honorifics-font.js';

export interface NotebookExport {
  title: string;
  body: string;
  ownerName: string;
  generatedAt: Date;
}

/**
 * A notebook as a print document, in the notes export's type and colours.
 * The text goes through the same Markdown renderer as the editor's preview,
 * which never lets raw HTML through, so the PDF says what the preview showed.
 */
export function renderNotebookDocument(notebook: NotebookExport): string {
  const date = notebook.generatedAt.toISOString().slice(0, 10);
  const body = notebook.body.trim() ? renderNotebookMarkdown(notebook.body, { internalLinks: 'text' }) : '<p class="empty">الدفتر فارغ.</p>';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>${escapeHtml(notebook.title)}</title>
<style>${honorificsFontFace()}${STYLES}</style></head>
<body>
<header class="cover">
  <h1 dir="auto">${escapeHtml(notebook.title)}</h1>
  <p class="meta">${escapeHtml(notebook.ownerName)} · ${date}</p>
</header>
<main class="notebook">
${body}
</main>
</body></html>`;
}

const STYLES = `
@page { size: A4; margin: 18mm 18mm 20mm; }
* { box-sizing: border-box; }
body { font-family: ${HONORIFICS_FAMILY}, 'Amiri', 'Noto Naskh Arabic', serif; font-size: 13pt; line-height: 1.85; color: #1b1b1b; margin: 0; }
.cover { text-align: center; padding: 8mm 0 6mm; border-bottom: 1px solid #c9b88f; margin-bottom: 8mm; }
.cover h1 { font-size: 24pt; margin: 0 0 2mm; }
.meta { color: #6b5d3f; margin: 0; }
.notebook h1, .notebook h2, .notebook h3, .notebook h4 { line-height: 1.4; margin: 6mm 0 2mm; break-after: avoid-page; }
.notebook h1 { font-size: 19pt; }
.notebook h2 { font-size: 16pt; border-bottom: 1px dotted #c9b88f; }
.notebook h3 { font-size: 14pt; }
.notebook h4, .notebook h5, .notebook h6 { font-size: 13pt; }
.notebook p { margin: 0 0 3mm; text-align: start; }
.notebook ul, .notebook ol { margin: 0 0 3mm; padding-inline-start: 8mm; }
.notebook li { margin: 0 0 1mm; }
.notebook blockquote { margin: 0 0 3mm; padding-inline-start: 4mm; border-inline-start: 3px solid #c9b88f; color: #333; }
.notebook blockquote p { margin-bottom: 1mm; }
.notebook code { font-family: 'DejaVu Sans Mono', monospace; font-size: 10pt; background: #f4efe2; padding: 0 1mm; border-radius: 2px; }
.notebook pre { background: #f4efe2; padding: 3mm; border-radius: 2px; white-space: pre-wrap; direction: ltr; text-align: left; }
.notebook pre code { background: none; padding: 0; }
.notebook hr { border: none; border-top: 1px solid #c9b88f; margin: 6mm 0; }
.notebook table { border-collapse: collapse; margin: 0 0 3mm; }
.notebook th, .notebook td { border: 1px solid #c9b88f; padding: 1mm 2.5mm; }
.notebook a { color: #8a3b12; }
.notebook u { text-underline-offset: 4px; }
.empty { text-align: center; color: #777; }
`;
