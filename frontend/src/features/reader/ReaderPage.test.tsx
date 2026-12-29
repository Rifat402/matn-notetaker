import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { annotation, book, page, shelfEntry } from '../../test/fixtures';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { fakePdfTab } from '../../test/pdfTab';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';
import { useReaderStore } from './readerStore';

const PAGE_TEXT = 'الكلام هو اللفظ المركب المفيد بالوضع';
const pagePath = (n: number) => `/books/${book.id}/pages/${n}`;

function serveBook(annotations = [annotation()]) {
  server.use(
    http.get(`/api/books/${book.id}`, () => HttpResponse.json(book)),
    http.get(`/api/books/${book.id}/toc`, () => HttpResponse.json([])),
    http.get(`/api/books/${book.id}/pages/:pageIndex`, ({ params }) => HttpResponse.json(page(Number(params.pageIndex), PAGE_TEXT))),
    http.get(`/api/books/${book.id}/pages/:pageIndex/annotations`, () => HttpResponse.json(annotations)),
    http.patch(`/api/shelf/${book.id}`, () => new HttpResponse(null, { status: 204 })),
    http.get('/api/shelf', () => HttpResponse.json([])),
  );
}

/** Selects text in the matn the way a mouse drag would, then releases the button. */
function selectText(start: number, end: number) {
  const matn = screen.getByTestId('matn');
  const walker = document.createTreeWalker(matn, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let seen = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent!.length;
    if (start >= seen && start <= seen + length) range.setStart(node, start - seen);
    if (end >= seen && end <= seen + length) {
      range.setEnd(node, end - seen);
      break;
    }
    seen += length;
  }
  range.getBoundingClientRect = () => new DOMRect(100, 100, 50, 20);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.mouseUp(matn);
}

describe('The reader', () => {
  beforeEach(() => useSessionAs());

  it('shows the page like a book page, with its marks', async () => {
    serveBook();
    renderApp(pagePath(1));
    const matn = await screen.findByTestId('matn');
    await waitFor(() => expect(matn.querySelector('[data-ids="ann-1"]')).toHaveTextContent('الكلا'));
    expect(matn).toHaveTextContent(PAGE_TEXT);
    expect(screen.getByRole('heading', { name: book.title })).toBeInTheDocument();
    expect(screen.getByText('ص5')).toBeInTheDocument();
  });

  it('highlights a selection at once with the highlighter in hand', async () => {
    serveBook([]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.post(`/api/books/${book.id}/pages/1/annotations`, async ({ request }) => {
        await capture(request);
        return HttpResponse.json(annotation({ id: 'new', startOffset: 7, endOffset: 9, color: 'green' }), { status: 201 });
      }),
    );
    renderApp(pagePath(1));
    await screen.findByTestId('matn');
    act(() => {
      useReaderStore.getState().setTool('highlight');
      useReaderStore.getState().setColor('green');
    });
    selectText(7, 9);
    await waitFor(() => expect(bodies).toEqual([{ kind: 'highlight', color: 'green', startOffset: 7, endOffset: 9 }]));
    await waitFor(() => expect(screen.getByTestId('matn').querySelector('[data-ids="new"]')).toHaveTextContent('هو'));
  });

  it('offers a menu for selected text and opens a margin note', async () => {
    serveBook([]);
    server.use(
      http.post(`/api/books/${book.id}/pages/1/annotations`, () =>
        HttpResponse.json(annotation({ id: 'note-1', kind: 'note', startOffset: 0, endOffset: 6 }), { status: 201 }),
      ),
    );
    const { user } = renderApp(pagePath(1));
    await screen.findByTestId('matn');
    selectText(0, 6);
    await user.click(await screen.findByRole('button', { name: /Add note/ }));
    const note = await screen.findByRole('article', { name: 'Margin note' });
    expect(within(note).getByText('الكلام')).toBeInTheDocument();
    await waitFor(() => expect(within(note).getByLabelText('Note')).toHaveFocus());
  });

  it('saves a margin note when the student finishes writing', async () => {
    serveBook([annotation({ id: 'note-1', kind: 'note', body: 'تعريف', startOffset: 0, endOffset: 6 })]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.patch('/api/annotations/note-1', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(annotation({ id: 'note-1', kind: 'note', body: 'تعريف الكلام', startOffset: 0, endOffset: 6 }));
      }),
    );
    const { user } = renderApp(pagePath(1));
    await user.click(await screen.findByRole('button', { name: 'تعريف' }));
    const textarea = screen.getByLabelText('Note');
    await waitFor(() => expect(textarea).toHaveFocus());
    await user.type(textarea, ' الكلام');
    await user.tab();
    await waitFor(() => expect(bodies).toEqual([{ body: 'تعريف الكلام' }]));
  });

  it('follows a link in a note to the page it names, without opening the note for editing', async () => {
    const body = `انظر [صفحة 3](/books/${book.id}/pages/3)`;
    serveBook([annotation({ id: 'note-1', kind: 'note', body, startOffset: 0, endOffset: 6 })]);
    const { user, router } = renderApp(pagePath(1));
    const link = await screen.findByRole('link', { name: 'صفحة 3' });
    await user.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(3)));
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument();
  });

  it('makes the open mark a revision card, and stops revising it', async () => {
    let inReview = false;
    const requests: string[] = [];
    serveBook([]);
    server.use(
      http.get(`/api/books/${book.id}/pages/:pageIndex/annotations`, () =>
        HttpResponse.json([annotation({ id: 'note-1', kind: 'note', body: 'تعريف', startOffset: 0, endOffset: 6, inReview })]),
      ),
      http.post('/api/review/cards', async ({ request }) => {
        requests.push(`add ${JSON.stringify(await request.json())}`);
        inReview = true;
        return HttpResponse.json({ added: 1, alreadyCards: 0 });
      }),
      http.delete('/api/review/cards/note-1', () => {
        requests.push('remove');
        inReview = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp(pagePath(1));
    await user.click(await screen.findByRole('article', { name: 'Margin note' }));
    await user.click(await screen.findByRole('button', { name: '＋ Revise' }));
    expect(await screen.findByRole('button', { name: '✓ Revising' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '✓ Revising' }));
    expect(await screen.findByRole('button', { name: '＋ Revise' })).toHaveAttribute('aria-pressed', 'false');
    expect(requests).toEqual(['add {"annotationId":"note-1"}', 'remove']);
  });

  it('opens a book linked without a page where the student left off', async () => {
    serveBook([]);
    server.use(http.get('/api/shelf', () => HttpResponse.json([{ ...shelfEntry, lastPageIndex: 2 }])));
    const { router } = renderApp(`/books/${book.id}`);
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(2)));
  });

  it('keeps a new note open while it is written, and saves it', async () => {
    serveBook([annotation({ id: 'note-1', kind: 'note', body: null, startOffset: 0, endOffset: 6 })]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.patch('/api/annotations/note-1', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(annotation({ id: 'note-1', kind: 'note', body: 'تعريف', startOffset: 0, endOffset: 6 }));
      }),
    );
    const { user } = renderApp(pagePath(1));
    const textarea = await screen.findByLabelText<HTMLTextAreaElement>('Note');
    await user.type(textarea, 'تعريف');
    expect(screen.getByLabelText('Note')).toBe(textarea);
    expect(textarea).toHaveFocus();
    await user.tab();
    await waitFor(() => expect(bodies).toEqual([{ body: 'تعريف' }]));
  });

  it('formats a note in bold, italic and underline, and shows the formatting once saved', async () => {
    serveBook([annotation({ id: 'note-1', kind: 'note', body: 'تعريف الكلام', startOffset: 0, endOffset: 6 })]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.patch('/api/annotations/note-1', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(annotation({ id: 'note-1', kind: 'note', body: '**تعريف** __الكلام__', startOffset: 0, endOffset: 6 }));
      }),
    );
    const { user } = renderApp(pagePath(1));
    await user.click(await screen.findByRole('button', { name: 'تعريف الكلام' }));
    const textarea = screen.getByLabelText<HTMLTextAreaElement>('Note');
    await waitFor(() => expect(textarea).toHaveFocus());
    textarea.setSelectionRange(0, 5);
    await user.click(screen.getByRole('button', { name: 'Bold' }));
    expect(textarea).toHaveValue('**تعريف** الكلام');
    expect(textarea).toHaveFocus();
    textarea.setSelectionRange(10, 16);
    await user.keyboard('{Control>}u{/Control}');
    expect(textarea).toHaveValue('**تعريف** __الكلام__');
    await user.tab();
    await waitFor(() => expect(bodies).toEqual([{ body: '**تعريف** __الكلام__' }]));
    const note = await screen.findByTitle('Edit note');
    expect(within(note).getByText('تعريف').tagName).toBe('STRONG');
    expect(within(note).getByText('الكلام').tagName).toBe('U');
  });

  it('rolls an optimistic mark back when the server refuses it', async () => {
    serveBook([]);
    server.use(
      http.post(`/api/books/${book.id}/pages/1/annotations`, () =>
        HttpResponse.json({ statusCode: 400, message: 'The marked passage runs past the end of the page' }, { status: 400 }),
      ),
    );
    renderApp(pagePath(1));
    await screen.findByTestId('matn');
    act(() => useReaderStore.getState().setTool('underline'));
    selectText(0, 3);
    expect(await screen.findByRole('alert')).toHaveTextContent('runs past the end');
    expect(screen.getByTestId('matn').querySelector('[data-ids]')).toBeNull();
  });

  it('erases a mark with the eraser', async () => {
    serveBook([annotation()]);
    let deleted = '';
    server.use(
      http.delete('/api/annotations/:id', ({ params }) => {
        deleted = String(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp(pagePath(1));
    const matn = await screen.findByTestId('matn');
    await waitFor(() => expect(matn.querySelector('[data-ids="ann-1"]')).not.toBeNull());
    await user.keyboard('e');
    await user.click(matn.querySelector('[data-ids="ann-1"]')!);
    await waitFor(() => expect(deleted).toBe('ann-1'));
  });

  it('exports the page being read as a PDF', async () => {
    serveBook();
    let exportUrl: URL | undefined;
    server.use(
      http.get('/api/exports/notes.pdf', ({ request }) => {
        exportUrl = new URL(request.url);
        return new HttpResponse(new Blob(['%PDF']), { headers: { 'Content-Type': 'application/pdf' } });
      }),
    );
    const pdfTab = fakePdfTab();
    try {
      const { user } = renderApp(pagePath(2));
      await user.click(await screen.findByRole('button', { name: 'Open this page as PDF' }));
      await waitFor(() => expect(pdfTab.tab.location.href).toBe('blob:pdf'));
      expect(Object.fromEntries(exportUrl!.searchParams)).toEqual({ bookId: book.id, pageIndex: '2', layout: 'pages' });
    } finally {
      pdfTab.restore();
    }
  });

  it('says why a page export failed, and closes the tab it opened', async () => {
    serveBook();
    server.use(
      http.get('/api/exports/notes.pdf', () =>
        HttpResponse.json({ statusCode: 429, message: 'Too many exports, try again in a minute' }, { status: 429 }),
      ),
    );
    const pdfTab = fakePdfTab();
    try {
      const { user } = renderApp(pagePath(1));
      await user.click(await screen.findByRole('button', { name: 'Open this page as PDF' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Too many exports');
      expect(pdfTab.tab.close).toHaveBeenCalled();
    } finally {
      pdfTab.restore();
    }
  });

  it('counts quick key presses from the page being opened, not the one still on screen', async () => {
    serveBook([]);
    const { router } = renderApp(pagePath(3));
    await screen.findByTestId('matn');
    // Both presses land before the reader re-renders: the second must go on from page 2.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(1)));
  });

  it('turns pages with the arrow keys: right goes forward, left goes back', async () => {
    serveBook([]);
    const { user, router } = renderApp(pagePath(2));
    await screen.findByTestId('matn');
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(3)));
    await user.keyboard('{ArrowRight}');
    expect(router.state.location.pathname).toBe(pagePath(3));
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(2)));
  });

  it('picks tools from the toolbar and keyboard', async () => {
    serveBook([]);
    const { user } = renderApp(pagePath(1));
    await screen.findByTestId('matn');
    await user.click(screen.getByRole('button', { name: 'Pen' }));
    expect(screen.getByRole('button', { name: 'Pen' })).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('remembers the reading position', async () => {
    serveBook([]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.patch(`/api/shelf/${book.id}`, async ({ request }) => {
        await capture(request);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp(pagePath(2));
    await waitFor(() => expect(bodies).toContainEqual({ lastPageIndex: 2 }), { timeout: 2000 });
  });

  it('saves the reading position at once when the student leaves the page', async () => {
    serveBook([]);
    const { bodies, capture } = recordBodies();
    server.use(
      http.patch(`/api/shelf/${book.id}`, async ({ request }) => {
        await capture(request);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = renderApp(pagePath(3));
    await screen.findByTestId('matn');
    await user.click(screen.getByRole('link', { name: '← Shelf' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await waitFor(() => expect(bodies).toContainEqual({ lastPageIndex: 3 }));
  });
});
