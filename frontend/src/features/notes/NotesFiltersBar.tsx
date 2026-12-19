import { ANNOTATION_KINDS, type ShelfEntryDto } from '@matn/contracts';
import { useEffect, useState } from 'react';
import type { NotesFilters } from '../../shared/api/queryKeys';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import styles from './NotesFiltersBar.module.css';

interface NotesFiltersBarProps {
  filters: NotesFilters;
  books: ShelfEntryDto[];
  onChange: (key: 'q' | 'bookId' | 'kind', value: string | undefined) => void;
}

const SEARCH_DELAY_MS = 300;

export function NotesFiltersBar({ filters, books, onChange }: NotesFiltersBarProps) {
  const [query, setQuery] = useState(filters.q ?? '');
  const debouncedQuery = useDebouncedValue(query, SEARCH_DELAY_MS);

  useEffect(() => {
    if ((filters.q ?? '') !== debouncedQuery) onChange('q', debouncedQuery || undefined);
  }, [debouncedQuery, filters.q, onChange]);

  return (
    <div className={`${styles.bar} no-print`} role="search">
      <label className="visually-hidden" htmlFor="notes-search">
        Search notes
      </label>
      <input
        id="notes-search"
        type="search"
        dir="auto"
        placeholder="Search notes and marked passages (harakat optional)…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <label className="visually-hidden" htmlFor="notes-book">
        Book
      </label>
      <select id="notes-book" value={filters.bookId ?? ''} onChange={(event) => onChange('bookId', event.target.value || undefined)}>
        <option value="">All books</option>
        {books.map(({ book }) => (
          <option key={book.id} value={book.id}>
            {book.title}
          </option>
        ))}
      </select>
      <label className="visually-hidden" htmlFor="notes-kind">
        Kind
      </label>
      <select id="notes-kind" value={filters.kind ?? ''} onChange={(event) => onChange('kind', event.target.value || undefined)}>
        <option value="">All marks</option>
        {ANNOTATION_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {kind[0].toUpperCase() + kind.slice(1)}
          </option>
        ))}
      </select>
    </div>
  );
}
