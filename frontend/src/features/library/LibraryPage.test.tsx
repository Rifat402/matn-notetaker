import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
    // From the main page, the book goes on the top of the shelf, even if it is already in a folder.
    expect(bodies).toEqual([{ reference: 'https://shamela.ws/book/11430', folderId: null }]);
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

  it('removes a book after asking, and keeps it gone', async () => {
    let removed = false;
    server.use(
      http.get('/api/shelf', () => HttpResponse.json(removed ? [] : [shelfEntry])),
      http.delete(`/api/shelf/entries/${shelfEntry.id}`, () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: `Actions for ${book.title}` }));
    await user.click(screen.getByRole('menuitem', { name: 'Remove…' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove book' });
    expect(dialog).toHaveTextContent('Your notes on it are kept');
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument());
  });

  describe('folders', () => {
    const fiqh = { id: '7a1c2e9e-0000-4000-8000-000000000001', name: 'الفقه', parentId: null, bookCount: 1 };
    const nahw = { id: '7a1c2e9e-0000-4000-8000-000000000002', name: 'النحو', parentId: null, bookCount: 0 };
    const hanbali = { id: '7a1c2e9e-0000-4000-8000-000000000003', name: 'الحنبلي', parentId: fiqh.id, bookCount: 0 };
    const otherBook = { ...book, id: '5b0f6a6e-0000-4000-8000-000000000009', title: 'الموطأ' };

    afterEach(() => vi.restoreAllMocks());

    it('browses like a file manager: folders and loose books at the top, a folder’s contents inside it', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, nahw, hanbali])),
        http.get('/api/shelf', () =>
          HttpResponse.json([{ ...shelfEntry, folderId: hanbali.id }, { ...shelfEntry, id: 'e2', book: otherBook, folderId: null }]),
        ),
      );
      const { user, router } = renderApp('/');
      expect(await screen.findByRole('heading', { level: 1, name: 'My shelf' })).toBeInTheDocument();
      const tiles = await screen.findByRole('list', { name: 'Folders here' });
      expect(within(tiles).getAllByRole('button', { name: /^Open folder/ }).map((tile) => tile.textContent)).toEqual([
        '📁الفقه1 book',
        '📁النحو0 books',
      ]);
      expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual(['الموطأ']);

      await user.click(within(tiles).getByRole('button', { name: 'Open folder الفقه' }));
      expect(router.state.location.search).toBe(`?folder=${fiqh.id}`);
      expect(screen.getByRole('heading', { level: 1, name: 'الفقه' })).toBeInTheDocument();
      expect(screen.queryAllByRole('article')).toHaveLength(0);
      await user.click(screen.getByRole('button', { name: 'Open folder الحنبلي' }));
      expect(screen.getByRole('article', { name: book.title })).toBeInTheDocument();

      const path = screen.getByRole('navigation', { name: 'Folder path' });
      expect(within(path).getAllByRole('button').map((crumb) => crumb.textContent)).toEqual(['My shelf', 'الفقه']);
      await user.click(within(path).getByRole('button', { name: 'My shelf' }));
      expect(router.state.location.search).toBe('');

      const sidebar = screen.getByRole('complementary', { name: 'Folders' });
      await user.click(within(sidebar).getByRole('button', { name: /^النحو/ }));
      expect(screen.getByText(/This folder is empty/)).toBeInTheDocument();
    });

    it('lists every book, with where each one is, under All books', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, hanbali])),
        http.get('/api/shelf', () =>
          HttpResponse.json([{ ...shelfEntry, folderId: hanbali.id }, { ...shelfEntry, id: 'e2', book: otherBook, folderId: null }]),
        ),
      );
      const { user } = renderApp('/');
      const sidebar = await screen.findByRole('complementary', { name: 'Folders' });
      // Counts include the books in subfolders; nested folders start folded away.
      expect(await within(sidebar).findByRole('button', { name: /^الفقه/ })).toHaveTextContent('1');
      expect(within(sidebar).queryByRole('button', { name: /^الحنبلي/ })).not.toBeInTheDocument();
      await user.click(within(sidebar).getByRole('button', { name: 'Expand الفقه' }));
      expect(within(sidebar).getByRole('button', { name: /^الحنبلي/ })).toBeInTheDocument();

      await user.click(within(sidebar).getByRole('button', { name: /^All books/ }));
      expect(screen.getByRole('heading', { level: 1, name: 'All books' })).toBeInTheDocument();
      expect(within(screen.getByRole('article', { name: book.title })).getByText(/الفقه › الحنبلي/)).toBeInTheDocument();
      expect(within(screen.getByRole('article', { name: 'الموطأ' })).getByText(/My shelf/)).toBeInTheDocument();
    });

    it('searches the whole shelf by title, author and folder, and opens a folder from the results', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, nahw, hanbali])),
        http.get('/api/shelf', () =>
          HttpResponse.json([{ ...shelfEntry, folderId: hanbali.id }, { ...shelfEntry, id: 'e2', book: otherBook, folderId: null }]),
        ),
      );
      const { user, router } = renderApp(`/?folder=${nahw.id}`);
      const search = await screen.findByRole('searchbox', { name: 'Search your shelf' });
      // Both books are by ابن آجروم: hamza and harakat do not matter.
      await user.type(search, 'اجروم');
      expect(screen.getByRole('heading', { level: 1, name: 'Search your shelf' })).toBeInTheDocument();
      expect(screen.getByText(/2 books match “اجروم”\./)).toBeInTheDocument();
      expect(within(screen.getByRole('article', { name: book.title })).getByText(/الفقه › الحنبلي/)).toBeInTheDocument();
      expect(within(screen.getByRole('article', { name: 'الموطأ' })).getByText(/My shelf/)).toBeInTheDocument();
      await user.type(search, ' الموطا');
      expect(screen.getByText(/1 book matches “اجروم الموطا”\./)).toBeInTheDocument();
      expect(router.state.location.search).toContain('q=');

      await user.clear(search);
      await user.type(search, 'الفقه');
      expect(screen.getByText(/1 book and 1 folder match “الفقه”\./)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Open folder الفقه' }));
      expect(router.state.location.search).toBe(`?folder=${fiqh.id}`);
      expect(screen.getByRole('searchbox', { name: 'Search your shelf' })).toHaveValue('');

      await user.keyboard('/');
      expect(screen.getByRole('searchbox', { name: 'Search your shelf' })).toHaveFocus();
      await user.keyboard('غائب');
      expect(screen.getByText(/Nothing on your shelf matches “غائب”\./)).toBeInTheDocument();
      await user.keyboard('{Escape}');
      expect(screen.queryByText(/Nothing on your shelf matches/)).not.toBeInTheDocument();
    });

    it('sorts books by title, recently read or recently added, and remembers the choice', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([])),
        http.get('/api/shelf', () =>
          HttpResponse.json([
            { ...shelfEntry, addedAt: '2026-01-03T00:00:00Z', lastReadAt: null },
            { ...shelfEntry, id: 'e2', book: otherBook, addedAt: '2026-01-01T00:00:00Z', lastReadAt: '2026-02-01T00:00:00Z' },
          ]),
        ),
      );
      const { user, unmount } = renderApp('/');
      const titles = () => screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'));
      await screen.findAllByRole('article');
      expect(titles()).toEqual([book.title, 'الموطأ']);
      await user.selectOptions(screen.getByRole('combobox', { name: 'Sort books by' }), 'Recently read');
      expect(titles()).toEqual(['الموطأ', book.title]);
      await user.selectOptions(screen.getByRole('combobox', { name: 'Sort books by' }), 'Title');
      expect(titles()).toEqual(['الموطأ', book.title]);
      unmount();
      renderApp('/');
      await screen.findAllByRole('article');
      expect(screen.getByRole('combobox', { name: 'Sort books by' })).toHaveValue('title');
    });

    it('moves a book into a folder from its menu', async () => {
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
      await user.click(await screen.findByRole('button', { name: `Actions for ${book.title}` }));
      await user.click(screen.getByRole('menuitem', { name: 'Move to…' }));
      const dialog = screen.getByRole('dialog', { name: `Move "${book.title}"` });
      const place = within(dialog).getByLabelText('Move it to');
      // Where it already is cannot be chosen.
      expect(within(place).getByRole('option', { name: /My shelf/ })).toBeDisabled();
      await user.selectOptions(place, fiqh.id);
      await user.click(within(dialog).getByRole('button', { name: 'Move' }));
      await waitFor(() => expect(bodies).toEqual([{ folderId: fiqh.id }]));
      // The card leaves the top of the shelf at once and the folder counts it.
      await waitFor(() => expect(screen.queryByRole('article', { name: book.title })).not.toBeInTheDocument());
      expect(within(screen.getByRole('list', { name: 'Folders here' })).getByRole('button', { name: 'Open folder الفقه' })).toHaveTextContent('1 book');
    });

    it('copies a book only to folders that do not hold it yet', async () => {
      const { bodies, capture } = recordBodies();
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh, nahw])),
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry, { ...shelfEntry, id: 'e2', folderId: fiqh.id }])),
        http.post('/api/shelf/entries', async ({ request }) => {
          await capture(request);
          return HttpResponse.json({ id: 'e3' }, { status: 201 });
        }),
      );
      const { user } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: `Actions for ${book.title}` }));
      await user.click(screen.getByRole('menuitem', { name: 'Copy to…' }));
      const place = screen.getByLabelText('Also put it in');
      const disabled = within(place)
        .getAllByRole('option')
        .filter((option) => (option as HTMLOptionElement).disabled)
        .map((option) => option.textContent?.trim());
      expect(disabled).toEqual(['My shelf (top level)', 'الفقه']);
      expect(place).toHaveValue(nahw.id);
      await user.click(screen.getByRole('button', { name: 'Copy' }));
      await waitFor(() => expect(bodies).toEqual([{ bookId: book.id, folderId: nahw.id }]));
    });

    it('says why the server refused a change', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
        http.post('/api/shelf/entries', () => HttpResponse.json({ statusCode: 409, message: 'This book is already in that folder' }, { status: 409 })),
      );
      const { user } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: `Actions for ${book.title}` }));
      await user.click(screen.getByRole('menuitem', { name: 'Copy to…' }));
      await user.click(screen.getByRole('button', { name: 'Copy' }));
      expect(await screen.findByText('This book is already in that folder')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Dismiss' }));
      expect(screen.queryByText('This book is already in that folder')).not.toBeInTheDocument();
    });

    it('adds a book to the folder the student is in', async () => {
      const { bodies, capture } = recordBodies();
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([])),
        http.post('/api/imports/shamela', async ({ request }) => {
          await capture(request);
          return HttpResponse.json(book, { status: 201 });
        }),
      );
      const { user } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
      const dialog = screen.getByRole('dialog', { name: 'Add a matn to your shelf' });
      expect(within(dialog).getByText(/It goes in/)).toHaveTextContent('It goes in: 📁 الفقه');
      await user.type(within(dialog).getByLabelText('Shamela book link or number'), '11430');
      await user.click(within(dialog).getByRole('button', { name: 'Import' }));
      await waitFor(() => expect(bodies).toEqual([{ reference: '11430', folderId: fiqh.id }]));
    });

    it('makes a book from a run of pages, next to the copy it came from', async () => {
      const { bodies, capture } = recordBodies();
      const made = { ...book, id: '22222222-2222-4222-8222-222222222222', title: 'باب الكلام', source: 'manual', shamelaBookId: null, pageCount: 2 };
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([{ ...shelfEntry, folderId: fiqh.id }])),
        http.post('/api/imports/excerpt', async ({ request }) => {
          await capture(request);
          return HttpResponse.json(made, { status: 201 });
        }),
      );
      const { user, router } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: `Actions for ${book.title}` }));
      await user.click(screen.getByRole('menuitem', { name: 'Make a book from pages…' }));
      const dialog = screen.getByRole('dialog', { name: 'Make a book from pages' });
      expect(within(dialog).getByText(/stays the author/)).toHaveTextContent(book.authorName!);
      const title = within(dialog).getByLabelText('Title');
      expect(title).toHaveValue(book.title);
      await user.clear(title);
      await user.type(title, 'باب الكلام');
      const first = within(dialog).getByLabelText('First page');
      await user.clear(first);
      await user.type(first, '2');
      expect(within(dialog).getByText(/Both pages are included/)).toHaveTextContent('2 pages of 3');
      await user.click(within(dialog).getByRole('button', { name: 'Make book' }));
      await waitFor(() =>
        expect(bodies).toEqual([{ sourceBookId: book.id, title: 'باب الكلام', firstPage: 2, lastPage: 3, folderId: fiqh.id }]),
      );
      await waitFor(() => expect(router.state.location.pathname).toBe(`/books/${made.id}/pages/1`));
    });

    it('creates a notebook in the folder the student is in, and opens it', async () => {
      const { bodies, capture } = recordBodies();
      const notebook = { id: '55555555-5555-4555-8555-555555555555', title: 'فوائد', body: '', createdAt: '2026-12-28T10:00:00Z', updatedAt: '2026-12-28T10:00:00Z' };
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([])),
        http.post('/api/notebooks', async ({ request }) => {
          await capture(request);
          return HttpResponse.json(notebook, { status: 201 });
        }),
        http.get(`/api/notebooks/${notebook.id}`, () => HttpResponse.json(notebook)),
      );
      const { user, router } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: '+ New notebook' }));
      const dialog = screen.getByRole('dialog', { name: 'New notebook in "الفقه"' });
      await user.type(within(dialog).getByLabelText('Title'), ' فوائد {Enter}');
      await waitFor(() => expect(bodies).toEqual([{ title: 'فوائد', folderId: fiqh.id }]));
      await waitFor(() => expect(router.state.location.pathname).toBe(`/notebooks/${notebook.id}`));
      expect(await screen.findByRole('textbox', { name: 'Notebook title' })).toHaveValue('فوائد');
    });

    it('shows a notebook like a book that opens in its editor, and deletes it with its last place', async () => {
      const notebookBook = { ...book, id: '66666666-6666-4666-8666-666666666666', title: 'دفتر الطهارة', authorName: null, source: 'notebook' as const, shamelaBookId: null, pageCount: 1 };
      const entry = { ...shelfEntry, id: 'e9', book: notebookBook, lastPageIndex: 1, annotationCount: 0 };
      let removed = false;
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json(removed ? [] : [entry])),
        http.delete(`/api/shelf/entries/${entry.id}`, () => {
          removed = true;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user } = renderApp('/');
      const card = await screen.findByRole('article', { name: notebookBook.title });
      expect(within(card).getByRole('link', { name: notebookBook.title })).toHaveAttribute('href', `/notebooks/${notebookBook.id}`);
      expect(card).toHaveTextContent('📓 Notebook');
      expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
      expect(within(card).queryByRole('link', { name: 'Notes' })).not.toBeInTheDocument();

      await user.click(within(card).getByRole('button', { name: `Actions for ${notebookBook.title}` }));
      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Move to…', 'Copy to…', 'Remove…']);
      await user.click(screen.getByRole('menuitem', { name: 'Remove…' }));
      const dialog = screen.getByRole('dialog', { name: 'Delete notebook' });
      expect(dialog).toHaveTextContent('deletes the notebook and everything written in it');
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(screen.queryByRole('article', { name: notebookBook.title })).not.toBeInTheDocument());
      expect(removed).toBe(true);
    });

    it('creates a folder where the student is', async () => {
      const { bodies, capture } = recordBodies();
      let created = false;
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
        http.get('/api/folders', () => HttpResponse.json(created ? [fiqh, hanbali] : [fiqh])),
        http.post('/api/folders', async ({ request }) => {
          await capture(request);
          created = true;
          return HttpResponse.json(hanbali, { status: 201 });
        }),
      );
      const { user } = renderApp(`/?folder=${fiqh.id}`);
      await user.click(await screen.findByRole('button', { name: '+ New folder' }));
      const dialog = await screen.findByRole('dialog', { name: 'New folder inside "الفقه"' });
      expect(within(dialog).getByRole('button', { name: 'Create' })).toBeDisabled();
      await user.type(within(dialog).getByLabelText('Folder name'), '  الحنبلي {Enter}');
      await waitFor(() => expect(bodies).toEqual([{ name: 'الحنبلي', parentId: fiqh.id }]));
      expect(await screen.findByRole('button', { name: 'Open folder الحنبلي' })).toBeInTheDocument();
    });

    it('moves a folder from its menu, never into its own subfolders', async () => {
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
      await user.click(await screen.findByRole('button', { name: 'Actions for folder الفقه' }));
      await user.click(screen.getByRole('menuitem', { name: 'Move to…' }));
      const place = screen.getByLabelText('Move it to');
      const allowed = within(place)
        .getAllByRole('option')
        .filter((option) => !(option as HTMLOptionElement).disabled)
        .map((option) => option.textContent?.trim());
      expect(allowed).toEqual(['النحو']);
      await user.click(screen.getByRole('button', { name: 'Move' }));
      await waitFor(() => expect(bodies).toEqual([{ parentId: nahw.id }]));
    });

    it('deletes the open folder after asking, and goes up to where it was', async () => {
      let deleted = false;
      server.use(
        http.get('/api/shelf', () => HttpResponse.json([{ ...shelfEntry, folderId: deleted ? null : hanbali.id }])),
        http.get('/api/folders', () => HttpResponse.json(deleted ? [fiqh] : [fiqh, hanbali])),
        http.delete(`/api/folders/${hanbali.id}`, () => {
          deleted = true;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user, router } = renderApp(`/?folder=${hanbali.id}`);
      await user.click(await screen.findByRole('button', { name: 'Actions for folder الحنبلي' }));
      await user.click(screen.getByRole('menuitem', { name: 'Delete…' }));
      const dialog = screen.getByRole('dialog', { name: 'Delete folder' });
      expect(dialog).toHaveTextContent('Delete the folder "الحنبلي"?');
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(router.state.location.search).toBe(`?folder=${fiqh.id}`));
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Open folder الحنبلي' })).not.toBeInTheDocument());
    });

    it('opens the menu with a right-click, and moves through it with the keyboard', async () => {
      server.use(
        http.get('/api/folders', () => HttpResponse.json([fiqh])),
        http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
      );
      const { user } = renderApp('/');
      await user.pointer({ keys: '[MouseRight]', target: await screen.findByRole('article', { name: book.title }) });
      const items = screen.getAllByRole('menuitem');
      expect(items[0]).toHaveFocus();
      await user.keyboard('{ArrowUp}');
      expect(items.at(-1)).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: `Actions for ${book.title}` })).toHaveFocus();
    });

    describe('dragging', () => {
      /** jsdom lays nothing out: give the book card and the folder tile places on screen. */
      function layOut() {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
          const at = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
          if (this.matches('article')) return at(0, 100, 100, 150);
          if (this.matches('li') && this.textContent?.includes('النحو')) return at(300, 0, 150, 50);
          return at(0, 0, 0, 0);
        });
      }

      async function dragCardToNahw(card: HTMLElement, options: { ctrlKey?: boolean } = {}) {
        fireEvent.mouseDown(card, { button: 0, clientX: 50, clientY: 150 });
        fireEvent.mouseMove(document, { clientX: 60, clientY: 150 });
        const tile = screen.getByRole('button', { name: 'Open folder النحو' }).closest('li')!;
        // Keep moving, as a hand does, until the shelf has measured its folders and shows the tile ready for the drop.
        await waitFor(() => {
          fireEvent.mouseMove(document, { clientX: 375, clientY: 25, ...options });
          expect(tile.className).toMatch(/allowed/);
        });
        fireEvent.mouseUp(document, { clientX: 375, clientY: 25, ...options });
      }

      it('moves a book dropped on a folder', async () => {
        layOut();
        const { bodies, capture } = recordBodies();
        server.use(
          http.get('/api/folders', () => HttpResponse.json([nahw])),
          http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
          http.put(`/api/shelf/entries/${shelfEntry.id}/folder`, async ({ request }) => {
            await capture(request);
            return new HttpResponse(null, { status: 204 });
          }),
        );
        renderApp('/');
        await dragCardToNahw(await screen.findByRole('article', { name: book.title }));
        await waitFor(() => expect(bodies).toEqual([{ folderId: nahw.id }]));
      });

      it('copies a book dropped with Ctrl held', async () => {
        layOut();
        const { bodies, capture } = recordBodies();
        server.use(
          http.get('/api/folders', () => HttpResponse.json([nahw])),
          http.get('/api/shelf', () => HttpResponse.json([shelfEntry])),
          http.post('/api/shelf/entries', async ({ request }) => {
            await capture(request);
            return HttpResponse.json({ id: 'e2' }, { status: 201 });
          }),
        );
        renderApp('/');
        await dragCardToNahw(await screen.findByRole('article', { name: book.title }), { ctrlKey: true });
        await waitFor(() => expect(bodies).toEqual([{ bookId: book.id, folderId: nahw.id }]));
      });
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
      expect(bodies).toEqual([{ reference: '11371', folderId: null }]);
    });

    it('still offers import by link and by pasting', async () => {
      const { user } = renderApp('/');
      await user.click(await screen.findByRole('button', { name: '+ Add a matn' }));
      await user.click(await screen.findByRole('tab', { name: 'By Shamela link' }));
      expect(screen.getByLabelText('Shamela book link or number')).toBeInTheDocument();
    });
  });
});
