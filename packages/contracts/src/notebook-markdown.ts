import MarkdownIt from 'markdown-it';
import { parseInternalHref } from './internal-links.js';

/**
 * Notebooks are written in Markdown (CommonMark), with the same inline
 * formatting as notes: **bold**, *italic* and __underline__ (where plain
 * Markdown would make __ bold). Raw HTML is shown as typed, never run, and
 * every block takes the direction of its own text, so Arabic and English
 * paragraphs sit side by side.
 */
const markdown = new MarkdownIt({ html: false, linkify: true, breaks: true });

/** Blocks whose text decides their own direction. */
const DIRECTIONAL_BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'td', 'th']);

markdown.core.ruler.push('auto_direction', (state) => {
  for (const token of state.tokens) {
    if (token.nesting === 1 && DIRECTIONAL_BLOCKS.has(token.tag)) token.attrSet('dir', 'auto');
  }
});

/**
 * __underline__, read as notes read it: anywhere, even inside a word (as in
 * "و__مسطر__", where Markdown's own rules would leave the underscores), as
 * long as the text inside does not start or end with a space.
 */
const UNDERLINE = /^__(?=\S)([\s\S]*?\S)__/;
markdown.inline.ruler.before('emphasis', 'underline', (state, silent) => {
  const start = state.pos;
  if (!state.src.startsWith('__', start)) return false;
  const match = UNDERLINE.exec(state.src.slice(start, state.posMax));
  if (!match) return false;
  if (!silent) {
    const { posMax } = state;
    state.push('underline_open', 'u', 1);
    state.pos = start + 2;
    state.posMax = start + 2 + match[1].length;
    state.md.inline.tokenize(state);
    state.posMax = posMax;
    state.push('underline_close', 'u', -1);
  }
  state.pos = start + match[0].length;
  return true;
});

/** How a notebook's links to its own library come out: as links, or (in a PDF, where they lead nowhere) as text. */
export interface NotebookRenderOptions {
  internalLinks?: 'link' | 'text';
}

interface RenderEnv {
  internalLinks: 'link' | 'text';
  /** For each open link, whether it was written as text; links do not nest, but the stack is cheap. */
  open: boolean[];
}

// Links to the web open beside the notebook; links into the library open in its place, like a page turn.
const defaultLinkOpen = markdown.renderer.rules.link_open ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options));
const defaultLinkClose = markdown.renderer.rules.link_close ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options));
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index];
  const state = renderEnv(env);
  const internal = parseInternalHref(String(token.attrGet('href') ?? '')) !== null;
  const asText = internal && state.internalLinks === 'text';
  state.open.push(asText);
  if (asText) return '<span class="internal-link">';
  if (internal) {
    token.attrSet('data-internal', '');
  } else {
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noreferrer');
  }
  return defaultLinkOpen(tokens, index, options, env, self);
};
markdown.renderer.rules.link_close = (tokens, index, options, env, self) =>
  renderEnv(env).open.pop() ? '</span>' : defaultLinkClose(tokens, index, options, env, self);

/** Ours, as renderNotebookMarkdown() passes it; anything else renders links as links. */
function renderEnv(env: unknown): RenderEnv {
  const candidate = env as Partial<RenderEnv> | undefined;
  return Array.isArray(candidate?.open) ? (candidate as RenderEnv) : { internalLinks: 'link', open: [] };
}

/** A notebook's text as HTML that is safe to put in a page. */
export function renderNotebookMarkdown(text: string, options: NotebookRenderOptions = {}): string {
  const env: RenderEnv = { internalLinks: options.internalLinks ?? 'link', open: [] };
  return markdown.render(text, env as unknown as Record<string, unknown>);
}
