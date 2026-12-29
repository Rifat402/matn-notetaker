import type { BookSearchHitDto } from '@matn/contracts';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { errorMessage } from '../../../shared/lib/errorMessage';
import type { BookSearch } from '../hooks/useBookSearch';
import styles from './SearchPanel.module.css';

interface SearchPanelProps {
  search: BookSearch;
  currentPage: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
}

/** "Find in this book": every match in the stored pages, by page, with the words around it. */
export function SearchPanel({ search, currentPage, inputRef, onClose }: SearchPanelProps) {
  const { result, activeIndex } = search;
  const hits = result?.hits ?? [];
  const pages = groupByPage(hits);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) search.previous(currentPage);
      else search.next(currentPage);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <section className={`${styles.panel} no-print`} aria-label="Search this book">
      <header className={styles.header}>
        <h2>Search this book</h2>
        <button type="button" className={styles.close} aria-label="Close search" onClick={onClose}>
          ×
        </button>
      </header>
      <input
        ref={inputRef}
        type="search"
        className={styles.input}
        aria-label="Words to find"
        placeholder="Words to find…"
        dir="auto"
        autoFocus
        value={search.query}
        onChange={(event) => search.setQuery(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <p className={styles.hint}>Harakat and hamza forms don’t matter. Enter goes to the next match, Shift+Enter to the previous.</p>

      {search.searchable && (
        <div className={styles.summary}>
          <p role="status">{summaryText(search)}</p>
          {hits.length > 0 && (
            <div className={styles.stepper}>
              <button type="button" aria-label="Previous match" onClick={() => search.previous(currentPage)}>
                ↑
              </button>
              <button type="button" aria-label="Next match" onClick={() => search.next(currentPage)}>
                ↓
              </button>
            </div>
          )}
        </div>
      )}
      {search.error ? (
        <p role="alert" className={styles.problem}>
          {errorMessage(search.error)}
        </p>
      ) : null}
      {result && result.storedPages < result.pageCount && (
        <p className={styles.notice}>
          Only {result.storedPages} of the book’s {result.pageCount} pages have been downloaded, so only those were
          searched. Shamela sends the others as you open them.
        </p>
      )}

      {pages.length > 0 && (
        <ol ref={listRef} className={styles.results} aria-label="Matches">
          {pages.map((group) => (
            <li key={group.pageIndex}>
              <h3 className={styles.pageHeading}>
                Page {group.pageIndex}
                {group.printedPage !== null && <span lang="ar"> · ص{group.printedPage}</span>}
                {group.volume && <span lang="ar"> · ج{group.volume}</span>}
              </h3>
              <ol>
                {group.hits.map(({ hit, index }) => (
                  <li key={index}>
                    <button
                      type="button"
                      className={styles.hit}
                      data-index={index}
                      aria-current={index === activeIndex ? 'true' : undefined}
                      onClick={() => search.select(index)}
                    >
                      {hit.part === 'footnotes' && <span className={styles.part}>Footnote</span>}
                      <span lang="ar" dir="rtl" className={styles.context}>
                        {hit.before}
                        <mark>{hit.match}</mark>
                        {hit.after}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
      {result?.truncated && <p className={styles.notice}>Only the first {hits.length} matches are listed. Add a word to narrow the search.</p>}
    </section>
  );
}

function summaryText({ query, result, isSearching, activeIndex }: BookSearch): string {
  if (!result) return isSearching ? 'Searching…' : '';
  const hits = result.hits;
  if (hits.length === 0) return isSearching ? 'Searching…' : `No matches for “${query.trim()}”`;
  const pages = new Set(hits.map((hit) => hit.pageIndex)).size;
  const total = `${hits.length}${result.truncated ? '+' : ''} ${hits.length === 1 ? 'match' : 'matches'} on ${pages} ${pages === 1 ? 'page' : 'pages'}`;
  return activeIndex === null ? total : `${activeIndex + 1} of ${total}`;
}

interface PageGroup {
  pageIndex: number;
  printedPage: number | null;
  volume: string | null;
  hits: { hit: BookSearchHitDto; index: number }[];
}

function groupByPage(hits: BookSearchHitDto[]): PageGroup[] {
  const groups: PageGroup[] = [];
  hits.forEach((hit, index) => {
    let group = groups.at(-1);
    if (group?.pageIndex !== hit.pageIndex) {
      group = { pageIndex: hit.pageIndex, printedPage: hit.printedPage, volume: hit.volume, hits: [] };
      groups.push(group);
    }
    group.hits.push({ hit, index });
  });
  return groups;
}
