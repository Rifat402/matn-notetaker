import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { LibraryReaderClient } from './library-reader.client.js';
import type { ShamelaPage } from './shamela-page.js';
import { ShamelaNotFoundError, ShamelaUnavailableError } from './shamela.errors.js';

const page: ShamelaPage = {
  shamelaBookId: 11371,
  pageIndex: 2,
  title: 'متن الآجرومية',
  author: { shamelaAuthorId: 900, name: 'ابن آجروم' },
  publisher: null,
  pageCount: 3,
  volume: '1',
  printedPage: 5,
  body: 'الكلام هو اللفظ',
  footnotes: null,
  toc: [{ title: 'باب الكلام', pageIndex: 2, children: [] }],
};

describe('LibraryReaderClient', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const config = { get: () => 'http://library-reader:8091' } as unknown as ConfigService<Env, true>;
  const client = new LibraryReaderClient(config);

  const requestedUrl = () => fetchMock.mock.calls[0]?.[0] as URL;

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterAll(() => vi.unstubAllGlobals());

  it('reads a page from the library reader', async () => {
    fetchMock.mockResolvedValue(Response.json(page));
    await expect(client.fetchPage(11371, 2)).resolves.toEqual(page);
    expect(requestedUrl().href).toBe('http://library-reader:8091/books/11371/pages/2');
  });

  it('reports a book or page that is not downloaded as not found', async () => {
    fetchMock.mockResolvedValue(Response.json({ message: 'no' }, { status: 404 }));
    await expect(client.fetchPage(1, 1)).rejects.toBeInstanceOf(ShamelaNotFoundError);
  });

  it('reports a reader that is down in plain words', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(client.fetchPage(1, 1)).rejects.toThrow('the local Shamela library reader is not running');
  });

  it('reports a reader error as unavailable', async () => {
    fetchMock.mockResolvedValue(Response.json({ message: 'boom' }, { status: 500 }));
    await expect(client.fetchPage(1, 1)).rejects.toBeInstanceOf(ShamelaUnavailableError);
  });

  it('refuses an answer that is not a page', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...page, pageCount: 'many' }));
    await expect(client.fetchPage(1, 1)).rejects.toThrow('unexpected answer');
  });

  it('searches downloaded books', async () => {
    const items = [{ shamelaBookId: 11371, title: 'متن الآجرومية', author: null }];
    fetchMock.mockResolvedValue(Response.json({ items }));
    await expect(client.searchBooks('اجروم')).resolves.toEqual(items);
    const url = requestedUrl();
    expect(url.pathname).toBe('/books');
    expect(url.searchParams.get('q')).toBe('اجروم');
  });
});
