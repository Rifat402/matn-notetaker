import { BookCopyService } from '../src/books/book-copy.service.js';
import { BooksRepository } from '../src/books/books.repository.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Copying books from a local Shamela library (API)', () => {
  let testApp: TestApp;

  const addBook = (shamelaBookId: number) =>
    testApp.shamela.addBook(shamelaBookId, {
      title: `كتاب ${shamelaBookId}`,
      author: 'مؤلف',
      pages: ['الصفحة الأولى', 'الصفحة الثانية', 'الصفحة الثالثة'],
    });

  /** Reads a page while the library is unavailable: it must come from the notebook's own copy. */
  async function readWithoutLibrary(agent: Awaited<ReturnType<typeof signedInAgent>>['agent'], bookId: string, pageIndex: number) {
    testApp.shamela.setUnavailable(true);
    try {
      return await agent.get(`/api/books/${bookId}/pages/${pageIndex}`);
    } finally {
      testApp.shamela.setUnavailable(false);
    }
  }

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('copies the whole book after an import, so it reads without the library', async () => {
    testApp.wholeBooks.enabled = true;
    addBook(4242);
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '4242' }).expect(201);
    await testApp.copiesFinished();

    const page = await readWithoutLibrary(agent, book.id, 3);
    expect(page.status).toBe(200);
    expect(page.body.body).toBe('الصفحة الثالثة');
  });

  it('leaves books from shamela.ws to be read page by page', async () => {
    testApp.wholeBooks.enabled = false;
    addBook(4343);
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '4343' }).expect(201);
    await testApp.copiesFinished();

    expect((await readWithoutLibrary(agent, book.id, 3)).status).toBe(502);
  });

  it('finishes interrupted copies when the server starts', async () => {
    testApp.wholeBooks.enabled = false;
    addBook(4444);
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '4444' }).expect(201);

    testApp.wholeBooks.enabled = true;
    testApp.app.get(BookCopyService).onApplicationBootstrap();
    const books = testApp.app.get(BooksRepository);
    await vi.waitFor(async () => expect(await books.isIncomplete(book.id)).toBe(false));

    expect((await readWithoutLibrary(agent, book.id, 2)).status).toBe(200);
  });
});
