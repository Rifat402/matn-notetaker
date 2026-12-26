import { addMatn, importMatn } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('PDF export (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  it('exports the notes of a book as a PDF download', async () => {
    const { agent } = await signedInAgent(testApp.app, 'Abdullah');
    const bookId = await importMatn(agent);
    await agent
      .post(`/api/books/${bookId}/pages/1/annotations`)
      .send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 5, body: 'باب مهم' })
      .expect(201);

    const response = await agent
      .get('/api/exports/notes.pdf')
      .query({ bookId, layout: 'pages' })
      .buffer(true)
      .expect(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="matn-notes-\d{4}-\d{2}-\d{2}\.pdf"$/);

    const html = testApp.pdf.documents.at(-1)!;
    expect(html).toContain('فوائد عمدة الفقه');
    expect(html).toContain('Abdullah');
    expect(html).toContain('<span class="side-body" dir="auto">باب مهم</span>');
    expect(html).toContain('class="matn with-margin"');
    // The notes were placed by a measuring draft first.
    expect(testApp.pdf.measured.at(-1)).toContain('data-measure="anchor:');
  });

  it('exports only the notes carrying a tag', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const { body: tag } = await agent.post('/api/tags').send({ name: 'للحفظ' }).expect(201);
    const pageUrl = `/api/books/${bookId}/pages/1/annotations`;
    await agent.post(pageUrl).send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 3, body: 'tagged', tagIds: [tag.id] }).expect(201);
    await agent.post(pageUrl).send({ kind: 'note', color: 'blue', startOffset: 4, endOffset: 6, body: 'untagged' }).expect(201);

    await agent.get('/api/exports/notes.pdf').query({ tagId: tag.id }).buffer(true).expect(200);
    const html = testApp.pdf.documents.at(-1)!;
    expect(html).toContain('tagged');
    expect(html).not.toContain('untagged');
    expect(html).toContain('الوسم: للحفظ');
  });

  it('exports a single page, marked or not', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    await agent
      .post(`/api/books/${bookId}/pages/2/annotations`)
      .send({ kind: 'note', color: 'green', startOffset: 0, endOffset: 5, body: 'on page two' })
      .expect(201);
    await agent
      .post(`/api/books/${bookId}/pages/1/annotations`)
      .send({ kind: 'note', color: 'green', startOffset: 0, endOffset: 4, body: 'on page one' })
      .expect(201);

    await agent.get('/api/exports/notes.pdf').query({ bookId, pageIndex: 2, layout: 'pages' }).buffer(true).expect(200);
    let html = testApp.pdf.documents.at(-1)!;
    expect(html).toContain('on page two');
    expect(html).not.toContain('on page one');
    expect(html).toContain('صفحة 2');

    // Remove the note: the page still prints, as plain text.
    const { body: notes } = await agent.get('/api/annotations').query({ bookId }).expect(200);
    const pageTwoNote = notes.items.find((item: { body: string }) => item.body === 'on page two');
    await agent.delete(`/api/annotations/${pageTwoNote.id}`).expect(204);
    await agent.get('/api/exports/notes.pdf').query({ bookId, pageIndex: 2, layout: 'pages' }).buffer(true).expect(200);
    html = testApp.pdf.documents.at(-1)!;
    expect(html).toContain('صفحة 2');
    expect(html).toContain('الْمَاءُ طَهُورٌ');
    expect(html).not.toContain('لا توجد تعليقات مطابقة');
  });

  it('refuses a page without its book, or past the end of the book', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    await agent.get('/api/exports/notes.pdf').query({ pageIndex: 1 }).expect(400);
    await agent.get('/api/exports/notes.pdf').query({ bookId, pageIndex: 0 }).expect(400);
    await agent.get('/api/exports/notes.pdf').query({ bookId, pageIndex: 99 }).expect(404);
  });

  it("refuses to export another student's book or tag", async () => {
    const { agent: owner } = await signedInAgent(testApp.app);
    const { body: manual } = await owner.post('/api/imports/manual').send({ title: 'Private', text: 'x' }).expect(201);
    const { body: tag } = await owner.post('/api/tags').send({ name: 'mine' }).expect(201);
    const { agent: stranger } = await signedInAgent(testApp.app);
    await stranger.get('/api/exports/notes.pdf').query({ bookId: manual.id }).expect(404);
    await stranger.get('/api/exports/notes.pdf').query({ tagId: tag.id }).expect(400);
  });
});
