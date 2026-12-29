import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

const SHARH_ID = 2002;
const SHARH_PAGES = ['المقدمة', 'أول باب الطهارة', 'تتمة الطهارة', 'أول باب الصلاة', 'الخاتمة'];

describe('Making a book from a run of pages (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    testApp.shamela.addBook(SHARH_ID, {
      title: 'الشرح الممتع',
      author: 'ابن عثيمين',
      pages: SHARH_PAGES,
      toc: [
        {
          title: 'كتاب الفقه',
          pageIndex: 1,
          children: [
            { title: 'باب الطهارة', pageIndex: 2, children: [] },
            { title: 'باب الصلاة', pageIndex: 4, children: [] },
          ],
        },
      ],
    });
  });
  afterAll(() => testApp.close());

  async function setUp() {
    const signedIn = await signedInAgent(testApp.app);
    const { body: source } = await signedIn.agent
      .post('/api/imports/shamela')
      .send({ reference: String(SHARH_ID) })
      .expect(201);
    return { ...signedIn, source };
  }

  it('makes a book of the chosen pages, both ends included, keeping the author', async () => {
    const { agent, source } = await setUp();
    const { body: folder } = await agent.post('/api/folders').send({ name: 'Taharah' }).expect(201);

    const { body: book } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: source.id, title: 'كتاب الطهارة', firstPage: 2, lastPage: 4, folderId: folder.id })
      .expect(201);
    expect(book).toMatchObject({
      title: 'كتاب الطهارة',
      authorName: 'ابن عثيمين',
      source: 'manual',
      shamelaBookId: null,
      pageCount: 3,
    });
    expect(book.id).not.toBe(source.id);

    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf.find((entry: { book: { id: string } }) => entry.book.id === book.id)).toMatchObject({ folderId: folder.id });

    const page = async (index: number) => (await agent.get(`/api/books/${book.id}/pages/${index}`).expect(200)).body;
    expect(await page(1)).toMatchObject({ pageIndex: 1, body: 'أول باب الطهارة', printedPage: 6 });
    expect((await page(3)).body).toBe('أول باب الصلاة');
    await agent.get(`/api/books/${book.id}/pages/4`).expect(404);

    const { body: toc } = await agent.get(`/api/books/${book.id}/toc`).expect(200);
    expect(toc).toEqual([
      expect.objectContaining({ title: 'باب الطهارة', pageIndex: 1, children: [] }),
      expect.objectContaining({ title: 'باب الصلاة', pageIndex: 3, children: [] }),
    ]);
  });

  it('keeps the pages already downloaded, so they read without Shamela', async () => {
    const { agent, source } = await setUp();
    await agent.get(`/api/books/${source.id}/pages/3`).expect(200);
    const { body: book } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: source.id, title: 'جزء', firstPage: 3, lastPage: 5 })
      .expect(201);

    testApp.shamela.setUnavailable(true);
    try {
      const { body: first } = await agent.get(`/api/books/${book.id}/pages/1`).expect(200);
      expect(first.body).toBe('تتمة الطهارة');
    } finally {
      testApp.shamela.setUnavailable(false);
    }
  });

  it('makes a book from a book that was itself made from pages', async () => {
    const { agent, source } = await setUp();
    const { body: outer } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: source.id, title: 'الأبواب', firstPage: 2, lastPage: 5 })
      .expect(201);
    const { body: inner } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: outer.id, title: 'الصلاة', firstPage: 3, lastPage: 3 })
      .expect(201);
    const { body: page } = await agent.get(`/api/books/${inner.id}/pages/1`).expect(200);
    expect(page.body).toBe('أول باب الصلاة');
    const { body: toc } = await agent.get(`/api/books/${inner.id}/toc`).expect(200);
    expect(toc).toEqual([expect.objectContaining({ title: 'باب الصلاة', pageIndex: 1 })]);
  });

  it('refuses a range outside the book or running backwards', async () => {
    const { agent, source } = await setUp();
    const send = (range: object) =>
      agent.post('/api/imports/excerpt').send({ sourceBookId: source.id, title: 'جزء', ...range });
    const { body } = await send({ firstPage: 2, lastPage: 6 }).expect(400);
    expect(body.message).toBe('That book has only 5 pages');
    await send({ firstPage: 4, lastPage: 2 }).expect(400);
    await send({ firstPage: 0, lastPage: 2 }).expect(400);
  });

  it("keeps a student's own books to that student", async () => {
    const { agent, source } = await setUp();
    const { body: mine } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: source.id, title: 'جزء', firstPage: 1, lastPage: 2 })
      .expect(201);
    const { agent: other } = await signedInAgent(testApp.app);
    await other.get(`/api/books/${mine.id}/pages/1`).expect(404);
    await other
      .post('/api/imports/excerpt')
      .send({ sourceBookId: mine.id, title: 'منسوخ', firstPage: 1, lastPage: 1 })
      .expect(404);
  });
});
