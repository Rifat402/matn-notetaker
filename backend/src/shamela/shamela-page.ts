export interface ShamelaTocNode {
  title: string;
  pageIndex: number;
  children: ShamelaTocNode[];
}

export interface ShamelaAuthor {
  shamelaAuthorId: number | null;
  name: string;
}

/** One page of a Shamela book with the book details shown around it. */
export interface ShamelaPage {
  shamelaBookId: number;
  pageIndex: number;
  title: string;
  author: ShamelaAuthor | null;
  publisher: string | null;
  pageCount: number;
  volume: string | null;
  printedPage: number | null;
  body: string;
  footnotes: string | null;
  toc: ShamelaTocNode[];
}
