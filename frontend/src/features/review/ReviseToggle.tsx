import type { AnnotationDto } from '@matn/contracts';
import { errorMessage } from '../../shared/lib/errorMessage';
import { useAddReviewCards, useRemoveReviewCard } from './hooks';
import styles from './ReviseToggle.module.css';

/** Makes a highlight, underline or note a revision card, or stops revising it. */
export function ReviseToggle({ annotation }: { annotation: AnnotationDto }) {
  const add = useAddReviewCards();
  const remove = useRemoveReviewCard();
  const busy = add.isPending || remove.isPending;
  const error = add.error ?? remove.error;
  const toggle = () => (annotation.inReview ? remove.mutate(annotation.id) : add.mutate({ annotationId: annotation.id }));
  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-pressed={annotation.inReview}
        aria-busy={busy || undefined}
        disabled={busy}
        title={annotation.inReview ? 'This passage is a revision card. Press to stop revising it.' : 'Make this passage a revision card, to recall it later on the Review page'}
        onClick={toggle}
      >
        {annotation.inReview ? '✓ Revising' : '＋ Revise'}
      </button>
      {error && (
        <span role="alert" className={styles.error}>
          {errorMessage(error)}
        </span>
      )}
    </>
  );
}
