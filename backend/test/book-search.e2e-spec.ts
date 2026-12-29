import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

const BOOK_ID = 3003;
/** Pages of a Shamela book are shared by every reader, so this test keeps a book to itself. */
const UNREAD_BOOK_ID = 3004;

describe('Searching inside a book (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    testApp.shamela.addBook(BOOK_ID, {
      title: 'زاد المستقنع',
      author: 'الحجاوي',
      pages: [
        'كِتَابُ الطَّهَارَةِ وَهِيَ ارْتِفَاعُ الحَدَثِ',
        'بَابُ الآنِيَةِ: كُلُّ إِنَاءٍ طَاهِرٍ',
        'المياه ثلاثة: طهور وطاهر ونجس، والطهارة بالماء',
        'باب الصلاة',
      ],
    });
    testApp.shamela.addBook(UNREAD_BOOK_ID, { title: 'متن', author: 'مؤلف', pages: ['الطهارة', 'الطهارة', 'الطهارة', 'الطهارة'] });
  });
  afterAll(() => testApp.close());

  async function bookWithPagesRead(...pages: number[]) {
    return bookOf(BOOK_ID, pages);
  }

  async function bookOf(shamelaId: number, pages: number[]) {
    const signedIn = await signedInAgent(testApp.app);
    const { body: book } = await signedIn.agent.post('/api/imports/shamela').send({ reference: String(shamelaId) }).expect(201);
    for (const page of pages) await signedIn.agent.get(`/api/books/${book.id}/pages/${page}`).expect(200);
    return { ...signedIn, book };
  }

  it('finds words without their harakat, page by page, with the words around them', async () => {
    const { agent, book } = await bookWithPagesRead(1, 2, 3);
    const { body } = await agent.get(`/api/books/${book.id}/search`).query({ q: 'الطهارة' }).expect(200);
    expect(body.hits).toEqual([
      expect.objectContaining({ pageIndex: 1, part: 'body', ordinal: 0, before: 'كِتَابُ ', match: 'الطَّهَارَةِ' }),
      expect.objectContaining({ pageIndex: 3, part: 'body', ordinal: 0, match: 'الطهارة', after: ' بالماء' }),
    ]);
    expect(body).toMatchObject({ truncated: false, pageCount: 4 });
  });

  it('folds hamza forms and finds words across a phrase', async () => {
    const { agent, book } = await bookWithPagesRead(2);
    const { body } = await agent.get(`/api/books/${book.id}/search`).query({ q: 'كل اناء' }).expect(200);
    expect(body.hits).toHaveLength(1);
    expect(body.hits[0]).toMatchObject({ pageIndex: 2, match: 'كُلُّ إِنَاءٍ' });
  });

  it('says how many pages were searched when the book is read page by page', async () => {
    const { agent, book } = await bookOf(UNREAD_BOOK_ID, [1]);
    const { body } = await agent.get(`/api/books/${book.id}/search`).query({ q: 'الطهارة' }).expect(200);
    expect(body).toMatchObject({ storedPages: 1, pageCount: 4 });
    expect(body.hits.map((hit: { pageIndex: number }) => hit.pageIndex)).toEqual([1]);
  });

  it('refuses a search too short to be useful, and books the student cannot read', async () => {
    const { agent, book } = await bookWithPagesRead(1);
    await agent.get(`/api/books/${book.id}/search`).query({ q: 'ا' }).expect(400);
    const other = await signedInAgent(testApp.app);
    const { body: pasted } = await other.agent
      .post('/api/imports/manual')
      .send({ title: 'مذكرة', text: 'الطهارة لغة النظافة' })
      .expect(201);
    await agent.get(`/api/books/${pasted.id}/search`).query({ q: 'الطهارة' }).expect(404);
    const { body: own } = await other.agent.get(`/api/books/${pasted.id}/search`).query({ q: 'النظافه' }).expect(200);
    expect(own.hits).toEqual([]);
    const { body: found } = await other.agent.get(`/api/books/${pasted.id}/search`).query({ q: 'النظافة' }).expect(200);
    expect(found).toMatchObject({ storedPages: 1, pageCount: 1, hits: [expect.objectContaining({ match: 'النظافة' })] });
  });

  it('refuses notebooks, which have no pages', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'دفتر' }).expect(201);
    await agent.get(`/api/books/${notebook.id}/search`).query({ q: 'دفتر' }).expect(400);
  });
});
