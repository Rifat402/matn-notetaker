import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Notebooks (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('creates, reads, edits and deletes a notebook', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: created } = await agent.post('/api/notebooks').send({ title: '  فوائد  ' }).expect(201);
    expect(created).toEqual({
      id: expect.any(String),
      title: 'فوائد',
      body: '',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const { body: edited } = await agent
      .patch(`/api/notebooks/${created.id}`)
      .send({ body: '# باب\n\n﴿الحمد لله﴾' })
      .expect(200);
    expect(edited).toMatchObject({ title: 'فوائد', body: '# باب\n\n﴿الحمد لله﴾' });
    expect(Date.parse(edited.updatedAt)).toBeGreaterThanOrEqual(Date.parse(created.updatedAt));

    const { body: renamed } = await agent.patch(`/api/notebooks/${created.id}`).send({ title: 'دفتر الفقه' }).expect(200);
    expect(renamed).toMatchObject({ title: 'دفتر الفقه', body: '# باب\n\n﴿الحمد لله﴾' });
    const { body: read } = await agent.get(`/api/notebooks/${created.id}`).expect(200);
    expect(read).toEqual(renamed);

    await agent.delete(`/api/notebooks/${created.id}`).expect(204);
    await agent.get(`/api/notebooks/${created.id}`).expect(404);
    await agent.delete(`/api/notebooks/${created.id}`).expect(404);
  });

  interface Entry {
    id: string;
    folderId: string | null;
    book: { id: string; title: string; source: string };
  }
  const shelfOf = async (agent: TestAgent) => (await agent.get('/api/shelf').expect(200)).body as Entry[];

  it('puts a new notebook on the shelf like a book, in the folder asked for', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد', folderId: fiqh.id }).expect(201);
    const { body: loose } = await agent.post('/api/notebooks').send({ title: 'مسودة' }).expect(201);

    const shelf = await shelfOf(agent);
    expect(shelf.find((entry) => entry.book.id === notebook.id)).toMatchObject({
      folderId: fiqh.id,
      book: { title: 'فوائد', source: 'notebook', shamelaBookId: null, pageCount: 1 },
    });
    expect(shelf.find((entry) => entry.book.id === loose.id)?.folderId).toBeNull();
    const { body: folders } = await agent.get('/api/folders').expect(200);
    expect(folders).toEqual([expect.objectContaining({ id: fiqh.id, bookCount: 1 })]);

    // Renaming the notebook renames it on the shelf.
    await agent.patch(`/api/notebooks/${notebook.id}`).send({ title: 'فوائد الطهارة' }).expect(200);
    expect((await shelfOf(agent)).find((entry) => entry.book.id === notebook.id)?.book.title).toBe('فوائد الطهارة');
  });

  it('moves and copies a notebook between folders, and deletes it with its last place', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد', body: 'نص' }).expect(201);
    const [entry] = await shelfOf(agent);
    await agent.put(`/api/shelf/entries/${entry.id}/folder`).send({ folderId: fiqh.id }).expect(204);
    const { body: copy } = await agent.post('/api/shelf/entries').send({ bookId: notebook.id, folderId: null }).expect(201);
    await agent.post('/api/shelf/entries').send({ bookId: notebook.id, folderId: fiqh.id }).expect(409);
    expect(new Set((await shelfOf(agent)).map((place) => place.folderId))).toEqual(new Set([fiqh.id, null]));

    // One of two places goes: the notebook stays.
    await agent.delete(`/api/shelf/entries/${copy.id}`).expect(204);
    expect((await agent.get(`/api/notebooks/${notebook.id}`).expect(200)).body.body).toBe('نص');
    // Its last place goes: so does the notebook, as nothing could find it again.
    await agent.delete(`/api/shelf/entries/${entry.id}`).expect(204);
    await agent.get(`/api/notebooks/${notebook.id}`).expect(404);
    expect(await shelfOf(agent)).toEqual([]);
  });

  it('keeps a notebook when its folder is deleted, as books are kept', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد', folderId: fiqh.id }).expect(201);
    await agent.delete(`/api/folders/${fiqh.id}`).expect(204);
    expect(await shelfOf(agent)).toEqual([expect.objectContaining({ folderId: null, book: expect.objectContaining({ id: notebook.id }) })]);
  });

  it('takes a deleted notebook off the shelf everywhere', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد' }).expect(201);
    await agent.post('/api/shelf/entries').send({ bookId: notebook.id, folderId: fiqh.id }).expect(201);
    await agent.delete(`/api/notebooks/${notebook.id}`).expect(204);
    expect(await shelfOf(agent)).toEqual([]);
  });

  it('has no pages: it cannot be read as a book or cut into one', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد', body: 'نص' }).expect(201);
    await agent.get(`/api/books/${notebook.id}/pages/1`).expect(404);
    const { body } = await agent
      .post('/api/imports/excerpt')
      .send({ sourceBookId: notebook.id, title: 'جزء', firstPage: 1, lastPage: 1 })
      .expect(400);
    expect(body.message).toBe('A notebook has no pages to make a book from');
  });

  it('refuses an empty title or an empty change', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/notebooks').send({ title: '   ' }).expect(400);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'دفتر' }).expect(201);
    await agent.patch(`/api/notebooks/${notebook.id}`).send({}).expect(400);
    await agent.get('/api/notebooks/not-a-uuid').expect(400);
  });

  it("keeps each student's notebooks to that student", async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: mine } = await agent.post('/api/notebooks').send({ title: 'سري', body: 'خاص' }).expect(201);
    const { agent: other } = await signedInAgent(testApp.app);

    expect(await shelfOf(other)).toEqual([]);
    const { body: theirFolder } = await other.post('/api/folders').send({ name: 'Mine' }).expect(201);
    await agent.post('/api/notebooks').send({ title: 'x', folderId: theirFolder.id }).expect(400);
    await other.post('/api/shelf/entries').send({ bookId: mine.id, folderId: null }).expect(404);
    await other.get(`/api/notebooks/${mine.id}`).expect(404);
    await other.patch(`/api/notebooks/${mine.id}`).send({ body: 'hacked' }).expect(404);
    await other.delete(`/api/notebooks/${mine.id}`).expect(404);
    await other.get(`/api/exports/notebooks/${mine.id}`).expect(404);
    const { body: still } = await agent.get(`/api/notebooks/${mine.id}`).expect(200);
    expect(still.body).toBe('خاص');
  });

  it('exports a notebook as a PDF, its Markdown rendered', async () => {
    const { agent } = await signedInAgent(testApp.app, 'Abdullah');
    const { body: notebook } = await agent
      .post('/api/notebooks')
      .send({ title: 'دفتر الطهارة', body: '## المياه\n\n**الماء** طهور __مهم__' })
      .expect(201);

    const response = await agent.get(`/api/exports/notebooks/${notebook.id}`).buffer(true).expect(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="matn-notebook-\d{4}-\d{2}-\d{2}\.pdf"$/);

    const html = testApp.pdf.documents.at(-1)!;
    expect(html).toContain('<h1 dir="auto">دفتر الطهارة</h1>');
    expect(html).toContain('Abdullah');
    expect(html).toContain('<h2 dir="auto">المياه</h2>');
    expect(html).toContain('<strong>الماء</strong> طهور <u>مهم</u>');
  });

  it('needs a signed-in student', async () => {
    await request(testApp.app.getHttpServer()).post('/api/notebooks').send({ title: 'x' }).expect(401);
  });
});
