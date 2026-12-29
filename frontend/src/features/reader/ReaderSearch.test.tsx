import type { BookSearchResultDto } from '@matn/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { book, page } from '../../test/fixtures';
import { useSessionAs } from '../../test/handlers';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const PAGES: Record<number, string> = {
  1: 'الكَلَامُ هُوَ اللَّفْظُ المُرَكَّبُ المُفِيدُ',
  2: 'باب الإعراب',
  3: 'المفيد فائدة، والمفيد هنا ما يحسن السكوت عليه',
};
const pagePath = (n: number) => `/books/${book.id}/pages/${n}`;

const hit = (pageIndex: number, ordinal: number, before: string, after: string) => ({
  pageIndex,
  volume: '1',
  printedPage: pageIndex + 4,
  part: 'body' as const,
  ordinal,
  before,
  match: 'المفيد',
  after,
});

function serveBook(result: Partial<BookSearchResultDto> = {}) {
  const searches: string[] = [];
  server.use(
    http.get(`/api/books/${book.id}`, () => HttpResponse.json(book)),
    http.get(`/api/books/${book.id}/toc`, () => HttpResponse.json([])),
    http.get(`/api/books/${book.id}/pages/:pageIndex`, ({ params }) => HttpResponse.json(page(Number(params.pageIndex), PAGES[Number(params.pageIndex)]))),
    http.get(`/api/books/${book.id}/pages/:pageIndex/annotations`, () => HttpResponse.json([])),
    http.patch(`/api/shelf/${book.id}`, () => new HttpResponse(null, { status: 204 })),
    http.get(`/api/books/${book.id}/search`, ({ request }) => {
      searches.push(new URL(request.url).searchParams.get('q')!);
      return HttpResponse.json({
        hits: [hit(1, 0, 'الكلام هو اللفظ المركب ', ''), hit(3, 0, '', ' فائدة، والمفيد…'), hit(3, 1, '…فائدة، و', ' هنا')],
        truncated: false,
        storedPages: 3,
        pageCount: 3,
        ...result,
      } satisfies BookSearchResultDto);
    }),
  );
  return searches;
}

const marksOnPage = () => [...screen.getByTestId('matn').querySelectorAll('mark.search-hit')].map((mark) => mark.textContent);

describe('Searching the book from the reader', () => {
  beforeEach(() => useSessionAs());

  it('opens with Ctrl+F, lists matches by page, and turns to the one chosen', async () => {
    const searches = serveBook();
    const { user, router } = renderApp(pagePath(2));
    await screen.findByTestId('matn');

    await user.keyboard('{Control>}f{/Control}');
    const box = await screen.findByRole('searchbox', { name: 'Words to find' });
    expect(box).toHaveFocus();
    await user.type(box, 'المفيد');

    const matches = await screen.findByRole('list', { name: 'Matches' });
    expect(screen.getByRole('status')).toHaveTextContent('3 matches on 2 pages');
    expect(within(matches).getByRole('heading', { name: /Page 3/ })).toHaveTextContent('ص7');
    expect(searches).toEqual(['المفيد']);

    await user.click(within(matches).getAllByRole('button')[2]);
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(3)));
    // Both matches on the page are marked, and the chosen one stands out.
    await waitFor(() => expect(marksOnPage()).toEqual(['المفيد', 'المفيد']));
    expect(screen.getByTestId('matn').querySelector('.search-hit-active')).toBe(screen.getByTestId('matn').querySelectorAll('mark')[1]);
    expect(screen.getByRole('status')).toHaveTextContent('3 of 3 matches on 2 pages');
  });

  it('steps through matches with Enter and Shift+Enter, starting from the page being read', async () => {
    serveBook();
    const { user, router } = renderApp(pagePath(2));
    await screen.findByTestId('matn');
    await user.click(screen.getByRole('button', { name: '⌕ Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Words to find' }), 'المفيد');
    await screen.findByRole('list', { name: 'Matches' });

    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(3)));
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('3 of 3');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(1)));
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3');
    // The page's own text, harakat and all, is what gets marked.
    await waitFor(() => expect(marksOnPage()).toEqual(['المُفِيدُ']));
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    await waitFor(() => expect(router.state.location.pathname).toBe(pagePath(3)));
    expect(screen.getByRole('status')).toHaveTextContent('3 of 3');
  });

  it('says when only some pages could be searched, and when nothing matched', async () => {
    serveBook({ hits: [], storedPages: 2, pageCount: 3 });
    const { user } = renderApp(pagePath(1));
    await screen.findByTestId('matn');
    await user.click(screen.getByRole('button', { name: '⌕ Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Words to find' }), 'غائب');
    expect(await screen.findByText('No matches for “غائب”')).toBeInTheDocument();
    expect(screen.getByText(/Only 2 of the book’s 3 pages have been downloaded/)).toBeInTheDocument();
  });

  it('waits for two letters, and clears the marks when the search is closed', async () => {
    const searches = serveBook();
    const { user } = renderApp(pagePath(1));
    await screen.findByTestId('matn');
    await user.click(screen.getByRole('button', { name: '⌕ Search' }));
    const box = screen.getByRole('searchbox', { name: 'Words to find' });
    await user.type(box, 'ا');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(searches).toEqual([]);
    await user.type(box, 'لمفيد');
    await waitFor(() => expect(marksOnPage()).toEqual(['المُفِيدُ']));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(marksOnPage()).toEqual([]);
  });
});
