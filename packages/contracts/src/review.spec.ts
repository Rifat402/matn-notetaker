import { describeInterval, NEW_CARD_SCHEDULE, scheduleReview, type ReviewSchedule } from './review.js';

const now = new Date('2026-12-28T10:00:00Z');
const days = (due: Date) => Math.round((due.getTime() - now.getTime()) / 86_400_000);

describe('scheduleReview', () => {
  it('spaces a new card out further each time it is known', () => {
    let card: ReviewSchedule = NEW_CARD_SCHEDULE;
    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      const next = scheduleReview(card, 'good', now);
      intervals.push(days(next.dueAt));
      card = next;
    }
    expect(intervals).toEqual([1, 3, 8, 20]);
  });

  it('brings a forgotten card back in ten minutes, starts it over, and slows it down', () => {
    const known = { intervalDays: 20, ease: 2.5, reps: 4, lapses: 0 };
    const forgotten = scheduleReview(known, 'again', now);
    expect(forgotten).toMatchObject({ intervalDays: 0, reps: 0, lapses: 1, ease: 2.3 });
    expect(forgotten.dueAt.getTime() - now.getTime()).toBe(10 * 60_000);
    expect(days(scheduleReview(forgotten, 'good', now).dueAt)).toBe(1);
  });

  it('waits less after a hard answer and more after an easy one', () => {
    const card = { intervalDays: 10, ease: 2.5, reps: 3, lapses: 0 };
    expect(days(scheduleReview(card, 'hard', now).dueAt)).toBe(12);
    expect(days(scheduleReview(card, 'good', now).dueAt)).toBe(25);
    expect(days(scheduleReview(card, 'easy', now).dueAt)).toBe(33);
    expect(scheduleReview({ ...card, ease: 1.3 }, 'hard', now).ease).toBe(1.3);
  });
});

describe('describeInterval', () => {
  it('says how long until the card would come back', () => {
    expect(describeInterval(NEW_CARD_SCHEDULE, 'again')).toBe('10 min');
    expect(describeInterval(NEW_CARD_SCHEDULE, 'good')).toBe('1 day');
    expect(describeInterval(NEW_CARD_SCHEDULE, 'easy')).toBe('4 days');
    expect(describeInterval({ intervalDays: 40, ease: 2.5, reps: 5, lapses: 0 }, 'good')).toBe('3 mo');
    expect(describeInterval({ intervalDays: 300, ease: 2.5, reps: 8, lapses: 0 }, 'good')).toBe('2.1 yr');
  });
});
