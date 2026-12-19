import { load, type CheerioAPI } from 'cheerio';
import type { AnyNode } from 'domhandler';
import type { Cheerio } from 'cheerio';
import type { ShamelaAuthor, ShamelaPage, ShamelaTocNode } from './shamela-page.js';
import { ShamelaUnavailableError } from './shamela.errors.js';

const BOOK_PAGE_HREF = /\/book\/\d+\/(\d+)/;
const AUTHOR_HREF = /\/author\/(\d+)/;
const LAST_PAGE_LABEL = 'الصفحة الأخيرة';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Turns a shamela.ws reader page (https://shamela.ws/book/{book}/{page}) into a ShamelaPage. */
export function parseShamelaPage(html: string, shamelaBookId: number, pageIndex: number): ShamelaPage {
  const $ = load(html);
  const content = $('.nass').first();
  if (content.length === 0) throw new ShamelaUnavailableError('The Shamela page has no text');
  const { body, footnotes } = parsePageText($, content);
  return {
    shamelaBookId,
    pageIndex,
    title: parseTitle($),
    author: parseAuthor($),
    publisher: parseMeta($, 'citation_publisher'),
    pageCount: Math.max(pageIndex, parseLastPageIndex($) ?? pageIndex),
    volume: parseVolume($),
    printedPage: parseInteger(content.attr('data-page-num')),
    body,
    footnotes,
    toc: parseToc($),
  };
}

function parseTitle($: CheerioAPI): string {
  const title = normalizeSpace($('section.page-head h1').first().text());
  return title || parseMeta($, 'citation_title') || 'Untitled';
}

function parseAuthor($: CheerioAPI): ShamelaAuthor | null {
  const link = $('section.page-head .page-sub a').first();
  const name = normalizeSpace(link.text()) || parseMeta($, 'citation_author');
  if (!name) return null;
  return { name, shamelaAuthorId: parseInteger(AUTHOR_HREF.exec(link.attr('href') ?? '')?.[1]) };
}

function parseMeta($: CheerioAPI, name: string): string | null {
  return normalizeSpace($(`meta[name="${name}"]`).attr('content') ?? '') || null;
}

function parseLastPageIndex($: CheerioAPI): number | null {
  const href = $(`.reader-bar a[aria-label="${LAST_PAGE_LABEL}"]`).first().attr('href');
  return parseInteger(BOOK_PAGE_HREF.exec(href ?? '')?.[1]);
}

function parseVolume($: CheerioAPI): string | null {
  return normalizeSpace(String($('#fld_part_top').val() ?? '')) || null;
}

function parsePageText($: CheerioAPI, content: Cheerio<AnyNode>) {
  const page = content.clone();
  page.find('a.btn_tag, span.anchor, script, style').remove();
  const footnoteNodes = page.find('.hamesh').remove();
  return {
    body: blockText($, page),
    footnotes: footnoteNodes.length > 0 ? blockText($, footnoteNodes) || null : null,
  };
}

/** Paragraph-preserving text: one line per <p> or <br>, inner whitespace collapsed. */
function blockText($: CheerioAPI, nodes: Cheerio<AnyNode>): string {
  nodes.find('br').replaceWith('\n');
  nodes.find('p, div').each((_, element) => {
    $(element).append('\n');
  });
  return nodes
    .text()
    .split('\n')
    .map(normalizeSpace)
    .filter(Boolean)
    .join('\n');
}

function parseToc($: CheerioAPI): ShamelaTocNode[] {
  return parseTocList($, $('aside.s-nav > ul').first());
}

function parseTocList($: CheerioAPI, list: Cheerio<AnyNode>): ShamelaTocNode[] {
  return list
    .children('li')
    .toArray()
    .map((item) => parseTocItem($, $(item)))
    .filter((node): node is ShamelaTocNode => node !== null);
}

function parseTocItem($: CheerioAPI, item: Cheerio<AnyNode>): ShamelaTocNode | null {
  const link = item.children('a').first();
  const pageIndex = parseInteger(BOOK_PAGE_HREF.exec(link.attr('href') ?? '')?.[1]);
  const title = normalizeSpace(link.text());
  if (pageIndex === null || !title) return null;
  return { title, pageIndex, children: parseTocList($, item.children('ul').first()) };
}

function parseInteger(value: string | undefined): number | null {
  if (!value) return null;
  const western = value.replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
  const parsed = Number.parseInt(western, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeSpace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
