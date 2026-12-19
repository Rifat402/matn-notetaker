import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Books, imports and the shelf (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    testApp.shamela.addBook(9771, {
      title: 'متن الآجرومية',
      author: 'ابن آجروم',
      pages: ['بسم الله الرحمن الرحيم', 'الكَلامُ هُوَ اللَّفْظُ المُرَكَّبُ', 'وأقسامه ثلاثة'],
      toc: [
        { title: 'باب الكلام', pageIndex: 2, children: [{ title: 'أقسامه', pageIndex: 3, children: [] }] },
      ],
    });
  });
  afterAll(() => testApp.close());

  it('imports a Shamela book from a link, shelves it and stores the first page', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent
      .post('/api/imports/shamela')
      .send({ reference: 'https://shamela.ws/book/9771/2' })
      .expect(201);
    expect(book).toMatchObject({
      title: 'متن الآجرومية',
      authorName: 'ابن آجروم',
      source: 'shamela',
      shamelaBookId: 9771,
      pageCount: 3,
    });
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf).toEqual([
      expect.objectContaining({ lastPageIndex: 1, annotationCount: 0, book: expect.objectContaining({ id: book.id }) }),
    ]);
  });

  it('reuses a book another student already imported without asking Shamela again', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const before = testApp.shamela.requests.length;
    await agent.post('/api/imports/shamela').send({ reference: '9771' }).expect(201);
    expect(testApp.shamela.requests.length).toBe(before);
  });

  it('fetches a page from Shamela on first read only, and grows the contents', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '9771' }).expect(201);
    const before = testApp.shamela.requests.length;
    const { body: page } = await agent.get(`/api/books/${book.id}/pages/2`).expect(200);
    expect(page).toEqual({
      bookId: book.id,
      pageIndex: 2,
      volume: '1',
      printedPage: 6,
      body: 'الكَلامُ هُوَ اللَّفْظُ المُرَكَّبُ',
      footnotes: null,
    });
    await agent.get(`/api/books/${book.id}/pages/2`).expect(200);
    expect(testApp.shamela.requests.length).toBe(before + 1);
    const { body: toc } = await agent.get(`/api/books/${book.id}/toc`).expect(200);
    expect(toc).toEqual([
      {
        id: expect.any(String),
        title: 'باب الكلام',
        pageIndex: 2,
        children: [{ id: expect.any(String), title: 'أقسامه', pageIndex: 3, children: [] }],
      },
    ]);
  });

  it('answers 404 for pages past the end of the book', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '9771' }).expect(201);
    await agent.get(`/api/books/${book.id}/pages/4`).expect(404);
    await agent.get(`/api/books/${book.id}/pages/0`).expect(400);
  });

  it('answers 502 with advice when Shamela is unreachable', async () => {
    const { agent } = await signedInAgent(testApp.app);
    testApp.shamela.setUnavailable(true);
    try {
      const { body } = await agent.post('/api/imports/shamela').send({ reference: '555' }).expect(502);
      expect(body.message).toBe(
        'Could not get the book from Shamela: shamela.ws refused the request: it blocks automated access. You can paste the text with a manual import instead.',
      );
    } finally {
      testApp.shamela.setUnavailable(false);
    }
  });

  it('answers 404 for a Shamela book that does not exist', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/imports/shamela').send({ reference: '424242' }).expect(404);
  });

  it('rejects references that are not Shamela books', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/imports/shamela').send({ reference: 'https://example.com/book/1' }).expect(400);
  });

  it('imports pasted text as a private book split into pages', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent
      .post('/api/imports/manual')
      .send({ title: 'الأربعون النووية', authorName: 'النووي', text: 'الحديث الأول\n---\nالحديث الثاني' })
      .expect(201);
    expect(book).toMatchObject({ source: 'manual', pageCount: 2, authorName: 'النووي', shamelaBookId: null });
    const { body: page } = await agent.get(`/api/books/${book.id}/pages/2`).expect(200);
    expect(page.body).toBe('الحديث الثاني');

    const { agent: stranger } = await signedInAgent(testApp.app);
    await stranger.get(`/api/books/${book.id}`).expect(404);
    await stranger.get(`/api/books/${book.id}/pages/1`).expect(404);
    await stranger.put(`/api/shelf/${book.id}`).expect(404);
  });

  it('records the reading position and removes books from the shelf', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: book } = await agent.post('/api/imports/shamela').send({ reference: '9771' }).expect(201);
    await agent.patch(`/api/shelf/${book.id}`).send({ lastPageIndex: 3 }).expect(204);
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf[0].lastPageIndex).toBe(3);
    await agent.delete(`/api/shelf/${book.id}`).expect(204);
    await agent.delete(`/api/shelf/${book.id}`).expect(404);
    await agent.patch(`/api/shelf/${book.id}`).send({ lastPageIndex: 2 }).expect(404);
    await agent.put(`/api/shelf/${book.id}`).expect(204);
  });

  it('validates ids in paths', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.get('/api/books/not-a-uuid').expect(400);
  });
});
