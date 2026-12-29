import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { book, indexItem, shelfEntry } from '../../test/fixtures';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { fakePdfTab } from '../../test/pdfTab';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

describe('The notes index', () => {
  const requests: URL[] = [];

  beforeEach(() => {
    requests.length = 0;
    useSessionAs();
    server.use(
      http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
      http.get('/api/tags', () => HttpResponse.json([{ id: 'tag-1', name: 'نحو', annotationCount: 1 }])),
      http.get('/api/annotations', ({ request }) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.searchParams.get('cursor')) {
          return HttpResponse.json({ items: [indexItem({ id: 'older', body: 'older note' })], nextCursor: null });
        }
        return HttpResponse.json({
          items: [indexItem({ id: 'n1', kind: 'note', body: 'فائدة في تعريف الكلام', tags: [{ id: 'tag-1', name: 'نحو' }] })],
          nextCursor: 'next',
        });
      }),
    );
  });

  it('lists notes with their passage, source and tags', async () => {
    renderApp('/notes');
    expect(await screen.findByText('فائدة في تعريف الكلام')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /page 1/ })).toHaveAttribute('href', `/books/${book.id}/pages/1`);
    expect(screen.getByRole('list', { name: 'Tags' })).toHaveTextContent('نحو');
  });

  it('makes revision cards of everything the filters find, after asking', async () => {
    const { bodies, capture } = recordBodies();
    server.use(
      http.post('/api/review/cards', async ({ request }) => {
        await capture(request);
        return HttpResponse.json({ added: 12, alreadyCards: 3 });
      }),
    );
    const { user } = renderApp('/notes?tagId=tag-1');
    await screen.findByText('فائدة في تعريف الكلام');
    await user.click(screen.getByRole('button', { name: 'Revise these' }));
    const dialog = screen.getByRole('dialog', { name: 'Make revision cards?' });
    expect(dialog).toHaveTextContent('tag “نحو”');
    await user.click(within(dialog).getByRole('button', { name: 'Make cards' }));
    expect(await screen.findByText(/Made 12 new revision cards \(3 already were\)\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start reviewing' })).toHaveAttribute('href', '/review');
    expect(bodies).toEqual([{ filter: { tagId: 'tag-1' } }]);
  });

  it('marks notes that are revision cards', async () => {
    server.use(
      http.get('/api/annotations', () => HttpResponse.json({ items: [indexItem({ id: 'n1', body: 'بطاقة', inReview: true })], nextCursor: null })),
    );
    renderApp('/notes');
    expect(await screen.findByText('بطاقة')).toBeInTheDocument();
    expect(screen.getByText(/Revising/)).toBeInTheDocument();
  });

  it('loads older notes on request', async () => {
    const { user } = renderApp('/notes');
    await user.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('older note')).toBeInTheDocument();
    expect(requests.at(-1)!.searchParams.get('cursor')).toBe('next');
  });

  it('keeps filters in the URL and sends them to the API', async () => {
    const { user, router } = renderApp(`/notes?bookId=${book.id}`);
    await screen.findByText('فائدة في تعريف الكلام');
    expect(requests.at(-1)!.searchParams.get('bookId')).toBe(book.id);

    await user.type(screen.getByLabelText('Search notes'), 'الكلام');
    await waitFor(() => expect(router.state.location.search).toContain('q='));
    await waitFor(() => expect(requests.at(-1)!.searchParams.get('q')).toBe('الكلام'));

    await user.click(screen.getByRole('button', { name: /^نحو/ }));
    await waitFor(() => expect(requests.at(-1)!.searchParams.get('tagId')).toBe('tag-1'));
    expect(screen.getByText(/tag “نحو”/)).toBeInTheDocument();
  });

  it('opens a PDF of the filtered notes in a new tab', async () => {
    let exportUrl: URL | undefined;
    server.use(
      http.get('/api/exports/notes.pdf', ({ request }) => {
        exportUrl = new URL(request.url);
        return new HttpResponse(new Blob(['%PDF']), { headers: { 'Content-Type': 'application/pdf' } });
      }),
    );
    const pdfTab = fakePdfTab();
    try {
      const { user } = renderApp(`/notes?bookId=${book.id}`);
      await user.click(await screen.findByRole('button', { name: 'Export PDF' }));
      await user.click(screen.getByLabelText(/Annotated pages/));
      await user.click(screen.getByRole('button', { name: 'Open PDF' }));

      // The tab opens on the click itself, so the browser lets it through, and shows the PDF once it is made.
      expect(pdfTab.open).toHaveBeenCalledWith('', '_blank');
      expect(pdfTab.tab.document.body.textContent).toBe('Preparing the PDF…');
      await waitFor(() => expect(pdfTab.tab.location.href).toBe('blob:pdf'));
      expect(exportUrl!.searchParams.get('layout')).toBe('pages');
      expect(exportUrl!.searchParams.get('bookId')).toBe(book.id);
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Export to PDF' })).not.toBeInTheDocument());
    } finally {
      pdfTab.restore();
    }
  });
});
