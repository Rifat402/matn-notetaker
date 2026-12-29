import { ANNOTATION_PALETTE, describeInterval, REVIEW_GRADES, scheduleReview, type ReviewCardDto, type ReviewDeckQuery, type ReviewGrade } from '@matn/contracts';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { FormattedText } from '../../shared/ui/FormattedText';
import { ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useAnswerReviewCard, useDueCards, useRemoveReviewCard, useReviewSummary } from './hooks';
import { whenDue } from './lib/whenDue';
import styles from './ReviewSession.module.css';

const GRADE_LABELS: Record<ReviewGrade, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
const GRADE_HINTS: Record<ReviewGrade, string> = {
  again: 'I did not remember it',
  hard: 'I remembered it, with effort',
  good: 'I remembered it',
  easy: 'I knew it at once',
};

type Tally = Record<ReviewGrade, number>;
const NO_ANSWERS: Tally = { again: 0, hard: 0, good: 0, easy: 0 };

/** One sitting: the cards due when it began, one at a time; forgotten ones come round again. */
export function ReviewSession({ deck, onFinish }: { deck: ReviewDeckQuery; onFinish: () => void }) {
  const due = useDueCards(deck, true);
  const answer = useAnswerReviewCard();
  const remove = useRemoveReviewCard();
  const [queue, setQueue] = useState<ReviewCardDto[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [tally, setTally] = useState<Tally>(NO_ANSWERS);

  if (due.data && queue === null) setQueue(due.data);
  const card = queue?.[0];

  const grade = (choice: ReviewGrade) => {
    if (!card || !revealed) return;
    answer.mutate({ annotationId: card.annotationId, grade: choice });
    setTally((current) => ({ ...current, [choice]: current[choice] + 1 }));
    setRevealed(false);
    setQueue((current) => {
      const rest = (current ?? []).slice(1);
      if (choice !== 'again') return rest;
      // Forgotten: it comes back at the end of this sitting, as a card being relearnt.
      const { dueAt, ...schedule } = scheduleReview(card, 'again', new Date());
      return [...rest, { ...card, ...schedule, dueAt: dueAt.toISOString() }];
    });
  };

  const stopRevising = () => {
    if (!card) return;
    remove.mutate(card.annotationId);
    setRevealed(false);
    setQueue((current) => (current ?? []).slice(1));
  };

  useSessionKeys({ active: card !== undefined, revealed, onReveal: () => setRevealed(true), onGrade: grade });

  if (due.isPending) return <Spinner label="Fetching the cards…" />;
  if (due.isError) return <ErrorMessage error={due.error} />;
  if (!card) return <SessionDone tally={tally} deck={deck} onFinish={onFinish} />;

  const answered = Object.values(tally).reduce((sum, count) => sum + count, 0);
  return (
    <section className={styles.session} aria-label="Review session">
      <div className={styles.progress}>
        <span role="status">
          {answered} done · {queue!.length} to go
        </span>
        <Button variant="ghost" onClick={onFinish}>
          End session
        </Button>
      </div>
      {(answer.isError || remove.isError) && <ErrorMessage error={answer.error ?? remove.error} />}
      <ReviewCard key={`${card.annotationId}:${answered}`} card={card} revealed={revealed} />
      {revealed ? (
        <div className={styles.answers} role="group" aria-label="How well did you know it?">
          {REVIEW_GRADES.map((choice, index) => (
            <button
              key={choice}
              type="button"
              className={`${styles.grade} ${styles[choice]}`}
              title={`${GRADE_HINTS[choice]} (${index + 1})`}
              onClick={() => grade(choice)}
            >
              <span className={styles.gradeLabel}>{GRADE_LABELS[choice]}</span>
              <span className={styles.gradeWhen}>{describeInterval(card, choice)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className={styles.answers}>
          <Button variant="primary" className={styles.reveal} autoFocus onClick={() => setRevealed(true)}>
            Show passage <kbd>Space</kbd>
          </Button>
        </div>
      )}
      <p className={styles.keys}>
        {revealed ? 'Keys 1–4 answer.' : 'Space or Enter shows the passage.'}{' '}
        <button type="button" className={styles.stop} onClick={stopRevising}>
          Stop revising this card
        </button>
      </p>
    </section>
  );
}

/** The card: where the passage is, the words around it, and the passage hidden until revealed. */
function ReviewCard({ card, revealed }: { card: ReviewCardDto; revealed: boolean }) {
  const where = [card.volume && `ج${card.volume}`, card.printedPage && `ص${card.printedPage}`].filter(Boolean).join(' ');
  const answerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (revealed) answerRef.current?.focus();
  }, [revealed]);

  return (
    <article className={styles.card} aria-label="Revision card">
      <header className={styles.cardHeader}>
        <span lang="ar">{card.bookTitle}</span>
        <span>
          page {card.pageIndex}
          {where && <span lang="ar"> ({where})</span>}
        </span>
        {card.tags.length > 0 && (
          <ul className={styles.tags} aria-label="Tags">
            {card.tags.map((tag) => (
              <li key={tag.id} dir="auto">
                {tag.name}
              </li>
            ))}
          </ul>
        )}
      </header>
      <p className={styles.matn} lang="ar" dir="rtl">
        {card.before}
        {revealed ? (
          <mark ref={answerRef} tabIndex={-1} className={styles.passage} style={{ background: ANNOTATION_PALETTE[card.color].wash }}>
            {card.passage}
          </mark>
        ) : (
          <span
            className={styles.blank}
            role="img"
            aria-label="The passage to recall"
            style={{ width: `${Math.min(Math.max(card.passage.length, 4), 48) * 0.55}em` }}
          />
        )}
        {card.after}
      </p>
      {revealed && (
        <footer className={styles.back}>
          {card.note && (
            <div className={styles.note} dir="auto">
              <FormattedText text={card.note} />
            </div>
          )}
          <Link to={`/books/${card.bookId}/pages/${card.pageIndex}`} target="_blank" className={styles.open}>
            Open the page ↗
          </Link>
        </footer>
      )}
    </article>
  );
}

function SessionDone({ tally, deck, onFinish }: { tally: Tally; deck: ReviewDeckQuery; onFinish: () => void }) {
  const summary = useReviewSummary(deck);
  const answered = Object.values(tally).reduce((sum, count) => sum + count, 0);
  return (
    <section className={styles.done} aria-label="Session finished">
      <h2>{answered > 0 ? 'Done for now' : 'Nothing is due'}</h2>
      {answered > 0 && (
        <p>
          {answered} {answered === 1 ? 'answer' : 'answers'}: {REVIEW_GRADES.filter((g) => tally[g] > 0).map((g) => `${tally[g]} ${GRADE_LABELS[g].toLowerCase()}`).join(', ')}.
        </p>
      )}
      {summary.data?.nextDueAt && summary.data.due === 0 && <p>The next card is due {whenDue(summary.data.nextDueAt)}.</p>}
      <div className={styles.doneActions}>
        <Button variant="primary" autoFocus onClick={onFinish}>
          Back to the decks
        </Button>
        <Link to="/">Go to your shelf</Link>
      </div>
    </section>
  );
}

/** Space or Enter shows the passage; 1–4 answer once it is shown. */
function useSessionKeys({ active, revealed, onReveal, onGrade }: { active: boolean; revealed: boolean; onReveal: () => void; onGrade: (grade: ReviewGrade) => void }) {
  const latest = useRef({ revealed, onReveal, onGrade });
  useEffect(() => {
    latest.current = { revealed, onReveal, onGrade };
  });
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey || (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const { revealed: shown, onReveal: reveal, onGrade: answer } = latest.current;
      if (!shown && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        reveal();
      } else if (shown && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        answer(REVIEW_GRADES[Number(event.key) - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);
}
