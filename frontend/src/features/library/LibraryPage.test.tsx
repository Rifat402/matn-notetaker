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
      http.delete(`/api/shelf/entries/${shelfEntry.id}`, () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: `Remove ${book.title} from shelf` }));
    await waitFor(() => expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument());
  });

  describe('folders', () => {
    const fiqh = { id: '7a1c2e9e-0000-4000-8000-000000000001', name: 'الفقه', parentId: null, bookCount: 1 };
    const nahw = { id: '7a1c2e9e-0000-4000-8000-000000000002', name: 'النحو', parentId: null, bookCount: 0 };
    const hanbali = { id: '7a1c2e9e-0000-4000-8000-000000000003', name: 'الحنبلي', parentId: fiqh.id, bookCount: 0 };
    const otherBook = { ...book, id: '5b0f6a6e-0000-4000-8000-000000000009', title: 'الموطأ' };

    afterEach(() => vi.restoreAllMocks());

    it('shows only the books in the chosen folder, and remembers the choice in the address', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, nahw])),
        http.get('/api/shelf', () =>
          HttpResponse.json([{ ...shelfEntry, folderId: fiqh.id }, { ...shelfEntry, id: 'e2', book: otherBook, folderId: null }]),
        ),
      );
      const { user, router } = renderApp('/');
      const folders = await screen.findByRole('complementary', { name: 'Folders' });
      expect(await screen.findAllByRole('article')).toHaveLength(2);

      await user.click(within(folders).getByRole('button', { name: /^الفقه/ }));
      expect(screen.getByRole('heading', { level: 1, name: 'الفقه' })).toBeInTheDocument();
      expect(screen.getByRole('article', { name: book.title })).toBeInTheDocument();
      expect(screen.queryByRole('article', { name: 'الموطأ' })).not.toBeInTheDocument();
      expect(router.state.location.search).toBe(`?folder=${fiqh.id}`);

      await user.click(within(folders).getByRole('button', { name: /Not in a folder/ }));
      expect(screen.getByRole('article', { name: 'الموطأ' })).toBeInTheDocument();
      expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument();

      await user.click(within(folders).getByRole('button', { name: /^النحو/ }));
      expect(screen.getByText(/This folder is empty/)).toBeInTheDocument();
    });

    it('files a book in a folder from its card', async () => {
      const { bodies, capture } = recordBodies();
      let folderId: string | null = null;
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([{ ...shelfEntry, folderId }])),
        http.put(`/api/shelf/entries/${shelfEntry.id}/folder`, async ({ request }) => {
          await capture(request);
          folderId = fiqh.id;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user } = renderApp('/');
      await user.selectOptions(await screen.findByRole('combobox', { name: `Folder for ${book.title}` }), 'الفقه');
      await waitFor(() => expect(bodies).toEqual([{ folderId: fiqh.id }]));
      const folders = screen.getByRole('complementary', { name: 'Folders' });
      await waitFor(() => expect(within(folders).getByRole('button', { name: /^الفقه/ })).toHaveTextContent('1'));
    });

    it('puts a copy of a book in another folder, and only where it is not yet', async () => {
      const { bodies, capture } = recordBodies();
      let copies = [{ ...shelfEntry, folderId: fiqh.id }];
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, nahw])),
        http.get('/api/shelf', () => HttpResponse.json(copies)),
        http.post('/api/shelf/entries', async ({ request }) => {
          await capture(request);
          copies = [...copies, { ...shelfEntry, id: 'e2', folderId: nahw.id }];
          return HttpResponse.json({ id: 'e2' }, { status: 201 });
        }),
      );
      const { user } = renderApp('/');
      const addMenu = await screen.findByRole('combobox', { name: `Also add ${book.title} to` });
      const offered = within(addMenu).getAllByRole('option', { hidden: true }).map((option) => option.textContent);
      expect(offered).toEqual(['Also add to…', 'No folder', 'النحو']);
      // The move menu keeps the current folder and disables nothing else yet.
      const moveMenu = screen.getByRole('combobox', { name: `Folder for ${book.title}` });
      expect(within(moveMenu).getByRole('option', { name: 'النحو' })).not.toBeDisabled();

      await user.selectOptions(addMenu, 'النحو');
      await waitFor(() => expect(bodies).toEqual([{ bookId: book.id, folderId: nahw.id }]));
      await waitFor(() => expect(screen.getAllByRole('article', { name: book.title })).toHaveLength(2));
      // Each copy's move menu now refuses the folder the other copy sits in.
      const [first] = screen.getAllByRole('combobox', { name: `Folder for ${book.title}` });
      expect(within(first).getByRole('option', { name: 'النحو' })).toBeDisabled();
    });

    it('explains when the server refuses a second copy in the same place', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
        http.post('/api/shelf/entries', () =>
          HttpResponse.json({ statusCode: 409, message: 'This book is already in that folder' }, { status: 409 }),
        ),
      );
      const { user } = renderApp('/');
      await user.selectOptions(await screen.findByRole('combobox', { name: `Also add ${book.title} to` }), 'الفقه');
      expect(await screen.findByText('This book is already in that folder')).toBeInTheDocument();
    });

    it('creates a folder and opens it', async () => {
      const { bodies, capture } = recordBodies();
      let created = false;
      vi.spyOn(window, 'prompt').mockReturnValue('  الحديث ');
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
        http.get('/api/folders', () => HttpResponse.json(created ? [{ ...nahw, name: 'الحديث' }] : [])),
        http.post('/api/folders', async ({ request }) => {
          await capture(request);
          created = true;
          return HttpResponse.json({ id: nahw.id, name: 'الحديث', parentId: null }, { status: 201 });
        }),
      );
      const { user, router } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: '+ New folder' }));
      await waitFor(() => expect(router.state.location.search).toBe(`?folder=${nahw.id}`));
      expect(bodies).toEqual([{ name: 'الحديث', parentId: null }]);
      expect(await screen.findByRole('heading', { level: 1, name: 'الحديث' })).toBeInTheDocument();
    });

    it('opens nested folders from the tree, the subfolder tiles and the path above the heading', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([hanbali, fiqh, nahw])),
        http.get('/api/shelf', () =>
          HttpResponse.json([{ ...shelfEntry, folderId: hanbali.id }, { ...shelfEntry, id: 'e2', book: otherBook, folderId: fiqh.id }]),
        ),
      );
      const { user } = renderApp('/');
      const folders = await screen.findByRole('complementary', { name: 'Folders' });
      // Counts include the books in subfolders; nested folders start folded away.
      expect(await within(folders).findByRole('button', { name: /^الفقه/ })).toHaveTextContent('2');
      expect(within(folders).queryByRole('button', { name: /^الحنبلي/ })).not.toBeInTheDocument();
      await user.click(within(folders).getByRole('button', { name: 'Expand الفقه' }));
      expect(within(folders).getByRole('button', { name: /^الحنبلي/ })).toHaveTextContent('1');

      await user.click(within(folders).getByRole('button', { name: /^الفقه/ }));
      expect(screen.getByRole('article', { name: 'الموطأ' })).toBeInTheDocument();
      expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument();
      const subfolders = screen.getByRole('list', { name: 'Subfolders' });
      await user.click(within(subfolders).getByRole('button', { name: /الحنبلي/ }));

      expect(screen.getByRole('heading', { level: 1, name: 'الحنبلي' })).toBeInTheDocument();
      expect(screen.getByRole('article', { name: book.title })).toBeInTheDocument();
      const path = screen.getByRole('navigation', { name: 'Folder path' });
      await user.click(within(path).getByRole('button', { name: 'الفقه' }));
      expect(screen.getByRole('heading', { level: 1, name: 'الفقه' })).toBeInTheDocument();
    });

    it('names folders by their path in the book menu', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([hanbali, fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
      );
      renderApp('/');
      const menu = await screen.findByRole('combobox', { name: `Folder for ${book.title}` });
      await waitFor(() =>
        expect(within(menu).getAllByRole('option').map((option) => option.textContent)).toEqual(['No folder', 'الفقه', 'الفقه › الحنبلي']),
      );
    });

    it('creates a subfolder inside the open folder', async () => {
      const { bodies, capture } = recordBodies();
      vi.spyOn(window, 'prompt').mockReturnValue('الحنبلي');
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([])),
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.post('/api/folders', async ({ request }) => {
          await capture(request);
          return HttpResponse.json({ id: hanbali.id, name: 'الحنبلي', parentId: fiqh.id }, { status: 201 });
        }),
      );
      const { user, router } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: '+ Subfolder' }));
      await waitFor(() => expect(router.state.location.search).toBe(`?folder=${hanbali.id}`));
      expect(bodies).toEqual([{ name: 'الحنبلي', parentId: fiqh.id }]);
    });

    it('moves a folder, never offering its own subfolders as the destination', async () => {
      const { bodies, capture } = recordBodies();
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([])),
        http.get('/api/folders', () => HttpResponse.json([hanbali, fiqh, nahw])),
        http.patch(`/api/folders/${fiqh.id}`, async ({ request }) => {
          await capture(request);
          return HttpResponse.json({ ...fiqh, parentId: nahw.id });
        }),
      );
      const { user } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: 'Move folder الفقه' }));
      const destination = screen.getByLabelText('Put it inside');
      expect(within(destination).getAllByRole('option').map((option) => option.textContent?.trim())).toEqual([
        'Top level (no parent folder)',
        'النحو',
      ]);
      await user.selectOptions(destination, 'النحو');
      await user.click(screen.getByRole('button', { name: 'Move' }));
      await waitFor(() => expect(bodies).toEqual([{ parentId: nahw.id }]));
    });

    it('deletes a folder after asking, and goes back to every book', async () => {
      let deleted = false;
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([{ ...shelfEntry, folderId: deleted ? null : fiqh.id }])),
        http.get('/api/folders', () => HttpResponse.json(deleted ? [] : [fiqh])),
        http.delete(`/api/folders/${fiqh.id}`, () => {
          deleted = true;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user, router } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: 'Delete folder الفقه' }));
      await waitFor(() => expect(router.state.location.search).toBe(''));
      expect(await screen.findByRole('article', { name: book.title })).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Delete folder الفقه' })).not.toBeInTheDocument());
    });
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
