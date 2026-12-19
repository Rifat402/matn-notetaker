import type { AnnotationColor, AnnotationKind, ExportLayout, TagDto } from '@matn/contracts';
import type { ExportAnnotationRecord } from '../annotations/annotations.repository.js';

export interface ExportAnnotation {
  id: string;
  kind: AnnotationKind;
  color: AnnotationColor;
  startOffset: number | null;
  endOffset: number | null;
  quote: string | null;
  body: string | null;
  inkPath: string | null;
  tags: string[];
}

export interface ExportPage {
  pageIndex: number;
  volume: string | null;
  printedPage: number | null;
  body: string;
  annotations: ExportAnnotation[];
}

export interface ExportBook {
  id: string;
  title: string;
  authorName: string | null;
  pages: ExportPage[];
}

export interface ExportDocument {
  ownerName: string;
  generatedAt: Date;
  layout: ExportLayout;
  filterLabel: string | null;
  books: ExportBook[];
}

/** Groups annotations, already in reading order, into books and pages. */
export function groupForExport(
  records: readonly ExportAnnotationRecord[],
  tags: ReadonlyMap<string, TagDto[]>,
): ExportBook[] {
  const books = new Map<string, ExportBook>();
  for (const record of records) {
    const book = books.get(record.bookId) ?? addBook(books, record);
    const page = findOrAddPage(book, record);
    page.annotations.push(toExportAnnotation(record, tags.get(record.id) ?? []));
  }
  return [...books.values()];
}

function addBook(books: Map<string, ExportBook>, record: ExportAnnotationRecord): ExportBook {
  const book = { id: record.bookId, title: record.bookTitle, authorName: record.authorName, pages: [] };
  books.set(record.bookId, book);
  return book;
}

function findOrAddPage(book: ExportBook, record: ExportAnnotationRecord): ExportPage {
  const last = book.pages.at(-1);
  if (last?.pageIndex === record.pageIndex) return last;
  const page = {
    pageIndex: record.pageIndex,
    volume: record.volume,
    printedPage: record.printedPage,
    body: record.pageBody,
    annotations: [],
  };
  book.pages.push(page);
  return page;
}

function toExportAnnotation(record: ExportAnnotationRecord, tags: TagDto[]): ExportAnnotation {
  return {
    id: record.id,
    kind: record.kind,
    color: record.color,
    startOffset: record.startOffset,
    endOffset: record.endOffset,
    quote: record.quote,
    body: record.body,
    inkPath: record.inkPath,
    tags: tags.map((tag) => tag.name),
  };
}
