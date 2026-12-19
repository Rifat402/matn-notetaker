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
    expect(html).toContain('<p class="note-body">باب مهم</p>');
    expect(html).toContain('class="matn"');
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

  it("refuses to export another student's book or tag", async () => {
    const { agent: owner } = await signedInAgent(testApp.app);
    const { body: manual } = await owner.post('/api/imports/manual').send({ title: 'Private', text: 'x' }).expect(201);
    const { body: tag } = await owner.post('/api/tags').send({ name: 'mine' }).expect(201);
    const { agent: stranger } = await signedInAgent(testApp.app);
    await stranger.get('/api/exports/notes.pdf').query({ bookId: manual.id }).expect(404);
    await stranger.get('/api/exports/notes.pdf').query({ tagId: tag.id }).expect(400);
  });
});
