import type { ReviewDeckQuery } from '@matn/contracts';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { EmptyState, ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useShelf } from '../library/hooks';
import { useTags } from '../tags/hooks';
import { useReviewSummary } from './hooks';
import { whenDue } from './lib/whenDue';
import styles from './ReviewPage.module.css';
import { ReviewSession } from './ReviewSession';

/** The deck being revised lives in the URL (?tagId=, ?bookId=), so it can be bookmarked. */
function useDeck(): [ReviewDeckQuery, (value: string) => void, string] {
  const [params, setParams] = useSearchParams();
  const tagId = params.get('tagId') ?? undefined;
  const bookId = params.get('bookId') ?? undefined;
  const deck: ReviewDeckQuery = tagId ? { tagId } : bookId ? { bookId } : {};
  const value = tagId ? `tag:${tagId}` : bookId ? `book:${bookId}` : '';
  const setDeck = (next: string) => {
    const [kind, id] = next.split(':');
    setParams(kind === 'tag' ? { tagId: id } : kind === 'book' ? { bookId: id } : {});
  };
  return [deck, setDeck, value];
}

/**
 * Revision: the cards made from highlights and notes, due today. Recall the
 * hidden passage, show it, and say how well it was known; known cards come
 * back later and later, forgotten ones again in the same sitting.
 */
export function ReviewPage() {
  const [deck, setDeck, deckValue] = useDeck();
  const [reviewing, setReviewing] = useState(false);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Review</h1>
        <p className={styles.lede}>Recall the hidden passage, show it, then say how well you knew it. What you know well comes back less often.</p>
      </header>
      {reviewing ? (
        <ReviewSession deck={deck} onFinish={() => setReviewing(false)} />
      ) : (
        <DeckOverview deck={deck} deckValue={deckValue} onDeck={setDeck} onStart={() => setReviewing(true)} />
      )}
    </main>
  );
}

interface DeckOverviewProps {
  deck: ReviewDeckQuery;
  deckValue: string;
  onDeck: (value: string) => void;
  onStart: () => void;
}

function DeckOverview({ deck, deckValue, onDeck, onStart }: DeckOverviewProps) {
  const summary = useReviewSummary(deck);
  const everything = useReviewSummary({});
  const tags = useTags();
  const shelf = useShelf();
  const books = uniqueBooks(shelf.data ?? []);

  if (everything.isPending) return <Spinner />;
  if (everything.isError) return <ErrorMessage error={everything.error} />;
  if (everything.data.total === 0) return <NoCardsYet />;

  return (
    <section className={styles.overview} aria-label="Deck">
      <label className={styles.deck}>
        Deck
        <select value={deckValue} onChange={(event) => onDeck(event.target.value)}>
          <option value="">All cards</option>
          {(tags.data?.length ?? 0) > 0 && (
            <optgroup label="By tag">
              {tags.data!.map((tag) => (
                <option key={tag.id} value={`tag:${tag.id}`}>
                  {tag.name}
                </option>
              ))}
            </optgroup>
          )}
          {books.length > 0 && (
            <optgroup label="By book">
              {books.map((book) => (
                <option key={book.id} value={`book:${book.id}`}>
                  {book.title}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>

      {summary.isPending && <Spinner />}
      {summary.isError && <ErrorMessage error={summary.error} />}
      {summary.data && (
        <div className={styles.status}>
          {summary.data.total === 0 ? (
            <p>No cards in this deck yet.</p>
          ) : summary.data.due > 0 ? (
            <>
              <p className={styles.dueCount}>
                <strong>{summary.data.due}</strong> {summary.data.due === 1 ? 'card' : 'cards'} due
                <span className={styles.ofTotal}> of {summary.data.total} in this deck</span>
              </p>
              <Button variant="primary" autoFocus onClick={onStart}>
                Start reviewing
              </Button>
            </>
          ) : (
            <p>
              All caught up.
              {summary.data.nextDueAt && ` The next card is due ${whenDue(summary.data.nextDueAt)}.`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function NoCardsYet() {
  return (
    <EmptyState title="No revision cards yet">
      <p>Make cards of the passages you want to remember:</p>
      <ul className={styles.howTo}>
        <li>
          In the reader, open a highlight or note and press <strong>＋ Revise</strong>.
        </li>
        <li>
          On the <Link to="/notes">Notes</Link> page, filter by a book or tag and press <strong>Revise these</strong> to make cards of them all.
        </li>
      </ul>
    </EmptyState>
  );
}

function uniqueBooks(entries: { book: { id: string; title: string; source: string } }[]) {
  const seen = new Set<string>();
  return entries
    .map((entry) => entry.book)
    .filter((book) => book.source !== 'notebook' && !seen.has(book.id) && seen.add(book.id));
}
