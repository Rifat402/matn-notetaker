import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { annotation, book, page, shelfEntry } from '../../test/fixtures';
import { recordBodies, useSessionAs, useShamelaLibrary } from '../../test/handlers';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

describe('The shelf', () => {
  beforeEach(() => {
    useSessionAs();
    useShamelaLibrary(null);
  });

  it('shows each book with the reading position and note count', async () => {
    server.use(http.get('/api/shelf', () => HttpResponse.json([shelfEntry])));
    renderApp('/');
    const card = await screen.findByRole('article', { name: book.title });
    expect(within(card).getByText('Page 2 of 3')).toBeInTheDocument();
    expect(within(card).getByText('4 notes')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /متن الآجرومية/ })).toHaveAttribute('href', `/books/${book.id}/pages/2`);
  });

  it('invites the student to add a first matn', async () => {
    server.use(http.get('/api/shelf', () => HttpResponse.json([])));
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Your shelf is empty' })).toBeInTheDocument();
  });

  it('imports from a Shamela link and opens the book', async () => {
    const { bodies, capture } = recordBodies();
    server.use(
      http.get('/api/shelf', () => HttpResponse.json([])),
      http.post('/api/imports/shamela', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(book, { status: 201 });
      }),
      http.get(`/api/books/${book.id}`, () => HttpResponse.json(book)),
      http.get(`/api/books/${book.id}/pages/:pageIndex`, ({ params }) => HttpResponse.json(page(Number(params.pageIndex)))),
      http.get(`/api/books/${book.id}/pages/1/annotations`, () => HttpResponse.json([annotation()])),
      http.patch(`/api/shelf/${book.id}`, () => new HttpResponse(null, { status: 204 })),
    );
    const { user, router } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
    await user.type(screen.getByLabelText('Shamela book link or number'), 'https://shamela.ws/book/11430');
    await user.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/books/${book.id}/pages/1`));
    expect(bodies).toEqual([{ reference: 'https://shamela.ws/book/11430' }]);
  });

  it('explains when Shamela refuses the import', async () => {
    server.use(
      http.get('/api/shelf', () => HttpResponse.json([])),
      http.post('/api/imports/shamela', () =>
        HttpResponse.json({ statusCode: 502, message: 'Could not get the book from Shamela: shamela.ws refused the request: it blocks automated access. You can paste the text with a manual import instead.' }, { status: 502 }),
      ),
    );
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
    await user.type(screen.getByLabelText('Shamela book link or number'), '11430');
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('blocks automated access');
  });

  it('counts pages while pasting a matn by hand', async () => {
    server.use(http.get('/api/shelf', () => HttpResponse.json([])));
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
    await user.click(screen.getByRole('tab', { name: 'Paste text' }));
    await user.type(screen.getByLabelText('Text'), 'الصفحة الأولى{Enter}---{Enter}الصفحة الثانية');
    expect(screen.getByText(/2 pages so far/)).toBeInTheDocument();
  });

  it('removes a book at once and keeps it gone', async () => {
    let removed = false;
    server.use(
      http.get('/api/shelf', () => HttpResponse.json(removed ? [] : [shelfEntry])),
      http.delete(`/api/shelf/${book.id}`, () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: `Remove ${book.title} from shelf` }));
    await waitFor(() => expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument());
  });

  describe('with a local Shamela library', () => {
    const downloaded = [
      { shamelaBookId: 11371, title: 'متن الآجرومية', author: 'ابن آجروم' },
      { shamelaBookId: 28107, title: 'الموطأ', author: 'مالك بن أنس' },
    ];

    beforeEach(() => {
      useShamelaLibrary(downloaded);
      server.use(http.get('/api/shelf', () => HttpResponse.json([])));
    });

    it('opens on the library, lists downloaded books and narrows them as the student types', async () => {
      const { user } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
      expect(await screen.findByRole('tab', { name: 'My Shamela library' })).toHaveAttribute('aria-selected', 'true');
      const list = await screen.findByRole('list', { name: 'Downloaded books' });
      expect(within(list).getAllByRole('listitem')).toHaveLength(2);

      await user.type(screen.getByLabelText('Search your downloaded books'), 'الموطأ');
      await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1));
      expect(within(list).getByText('مالك بن أنس')).toBeInTheDocument();
    });

    it('adds a downloaded book by its Shamela number and opens it', async () => {
      const { bodies, capture } = recordBodies();
      server.use(
        http.post('/api/imports/shamela', async ({ request }) => {
          await capture(request);
          return HttpResponse.json(book, { status: 201 });
        }),
      );
      const { user, router } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
      await user.click(await screen.findByRole('button', { name: 'Add متن الآجرومية' }));
      await waitFor(() => expect(router.state.location.pathname).toBe(`/books/${book.id}/pages/1`));
      expect(bodies).toEqual([{ reference: '11371' }]);
    });

    it('still offers import by link and by pasting', async () => {
      const { user } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
      await user.click(await screen.findByRole('tab', { name: 'By Shamela link' }));
      expect(screen.getByLabelText('Shamela book link or number')).toBeInTheDocument();
    });
  });
});
