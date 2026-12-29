import { NEW_CARD_SCHEDULE, type ReviewCardDto, type ReviewSummaryDto } from '@matn/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { book, shelfEntry } from '../../test/fixtures';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const card = (id: string, passage: string, overrides: Partial<ReviewCardDto> = {}): ReviewCardDto => ({
  ...NEW_CARD_SCHEDULE,
  annotationId: id,
  bookId: book.id,
  bookTitle: book.title,
  pageIndex: 1,
  volume: '1',
  printedPage: 5,
  kind: 'highlight',
  color: 'yellow',
  before: 'الكلام هو ',
  passage,
  after: ' بالوضع',
  note: null,
  tags: [],
  dueAt: '2026-12-28T00:00:00Z',
  lastReviewedAt: null,
  ...overrides,
});

const first = card('a1', 'اللفظ المركب المفيد', { note: 'تعريف **الكلام** اصطلاحا' });
const second = card('a2', 'بالوضع', { before: 'المفيد ', after: '' });

function serveReview(summary: ReviewSummaryDto, cards: ReviewCardDto[] = []) {
  const { bodies, capture } = recordBodies();
  const answered: string[] = [];
  server.use(
    http.get('/api/review/summary', () => HttpResponse.json(summary)),
    http.get('/api/review/due', () => HttpResponse.json(cards)),
    http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
    http.post('/api/review/cards/:id/answer', async ({ params, request }) => {
      answered.push(String(params.id));
      await capture(request);
      return HttpResponse.json(cards.find((c) => c.annotationId === params.id));
    }),
  );
  return { bodies, answered };
}

describe('Review', () => {
  beforeEach(() => useSessionAs());

  it('explains how to make cards when there are none', async () => {
    serveReview({ due: 0, total: 0, nextDueAt: null });
    renderApp('/review');
    const empty = (await screen.findByRole('heading', { name: 'No revision cards yet' })).parentElement!;
    expect(empty).toHaveTextContent('＋ Revise');
    expect(within(empty).getByRole('link', { name: 'Notes' })).toHaveAttribute('href', '/notes');
  });

  it('counts the cards due in the header and on the page', async () => {
    serveReview({ due: 2, total: 5, nextDueAt: null });
    renderApp('/review');
    expect(await screen.findByRole('link', { name: 'Review, 2 cards due' })).toBeInTheDocument();
    expect(await screen.findByText(/cards due/)).toHaveTextContent('2 cards due of 5 in this deck');
  });

  it('hides the passage, reveals it with the note, and schedules each answer; a forgotten card comes round again', async () => {
    const { bodies, answered } = serveReview({ due: 2, total: 2, nextDueAt: null }, [first, second]);
    const { user } = renderApp('/review');
    await user.click(await screen.findByRole('button', { name: 'Start reviewing' }));

    const cardOnScreen = () => screen.getByRole('article', { name: 'Revision card' });
    await screen.findByRole('article', { name: 'Revision card' });
    expect(cardOnScreen()).toHaveTextContent('الكلام هو');
    expect(cardOnScreen()).not.toHaveTextContent('اللفظ المركب المفيد');
    expect(within(cardOnScreen()).getByRole('img', { name: 'The passage to recall' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0 done · 2 to go');

    await user.keyboard(' ');
    expect(cardOnScreen()).toHaveTextContent('اللفظ المركب المفيد');
    expect(within(cardOnScreen()).getByText('الكلام', { selector: 'strong' })).toBeInTheDocument();
    const answers = screen.getByRole('group', { name: 'How well did you know it?' });
    expect(within(answers).getByRole('button', { name: /Again/ })).toHaveTextContent('10 min');
    expect(within(answers).getByRole('button', { name: /Good/ })).toHaveTextContent('1 day');

    await user.keyboard('1');
    expect(screen.getByRole('status')).toHaveTextContent('1 done · 2 to go');
    expect(cardOnScreen()).toHaveTextContent('المفيد');
    await user.keyboard('{Enter}');
    await user.click(within(screen.getByRole('group', { name: 'How well did you know it?' })).getByRole('button', { name: /Good/ }));

    // The forgotten card is back, now being relearnt.
    expect(cardOnScreen()).toHaveTextContent('الكلام هو');
    await user.keyboard(' ');
    await user.keyboard('3');
    expect(await screen.findByRole('heading', { name: 'Done for now' })).toBeInTheDocument();
    expect(screen.getByText(/3 answers: 1 again, 2 good/)).toBeInTheDocument();
    await waitFor(() => expect(answered).toEqual(['a1', 'a2', 'a1']));
    expect(bodies).toEqual([{ grade: 'again' }, { grade: 'good' }, { grade: 'good' }]);
  });

  it('reviews one deck, chosen by tag', async () => {
    const tag = { id: '44444444-4444-4444-8444-444444444444', name: 'تعريفات', annotationCount: 1 };
    const decks: string[] = [];
    serveReview({ due: 1, total: 1, nextDueAt: null });
    server.use(
      http.get('/api/tags', () => HttpResponse.json([tag])),
      http.get('/api/review/summary', ({ request }) => {
        decks.push(new URL(request.url).search);
        return HttpResponse.json({ due: 1, total: 1, nextDueAt: null });
      }),
    );
    const { user, router } = renderApp('/review');
    const deck = await screen.findByRole('combobox', { name: 'Deck' });
    await screen.findByRole('option', { name: 'تعريفات' });
    await user.selectOptions(deck, 'تعريفات');
    expect(router.state.location.search).toBe(`?tagId=${tag.id}`);
    await waitFor(() => expect(decks).toContain(`?tagId=${tag.id}`));
  });

  it('says when the next card is due once everything is reviewed', async () => {
    serveReview({ due: 0, total: 3, nextDueAt: new Date(Date.now() + 3 * 86_400_000).toISOString() });
    renderApp('/review');
    expect(await screen.findByText(/All caught up/)).toHaveTextContent('The next card is due in 3 days.');
  });
});
