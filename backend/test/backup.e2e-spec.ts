import { addMatn, importMatn, MATN_BOOK_ID, MATN_PAGES } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

type Agent = Awaited<ReturnType<typeof signedInAgent>>['agent'];

describe('Backing up and restoring a student’s work (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  /** A student with a little of everything: folders, a Shamela book, a pasted book, a notebook, marks, a tag and a card. */
  async function student() {
    const signedIn = await signedInAgent(testApp.app);
    const { agent } = signedIn;
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'الفقه' }).expect(201);
    const { body: hanbali } = await agent.post('/api/folders').send({ name: 'الحنبلي', parentId: fiqh.id }).expect(201);
    const matnId = await importMatn(agent);
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    await agent.put(`/api/shelf/entries/${shelf[0].id}/folder`).send({ folderId: hanbali.id }).expect(204);
    await agent.patch(`/api/shelf/${matnId}`).send({ lastPageIndex: 2 }).expect(204);
    const { body: pasted } = await agent.post('/api/imports/manual').send({ title: 'منظومة', author: 'ناظم', text: 'بيت أول\fبيت ثان' }).expect(201);
    const { body: notebook } = await agent.post('/api/notebooks').send({ title: 'فوائد', body: '# فوائد\n\nنص **مهم**', folderId: fiqh.id }).expect(201);
    const { body: tag } = await agent.post('/api/tags').send({ name: 'تعريفات' }).expect(201);
    const start = MATN_PAGES[1].indexOf('طَهُورٌ');
    const { body: note } = await agent
      .post(`/api/books/${matnId}/pages/2/annotations`)
      .send({ kind: 'note', color: 'green', startOffset: start, endOffset: start + 'طَهُورٌ'.length, body: 'أي مطهر', tagIds: [tag.id] })
      .expect(201);
    const { body: onPasted } = await agent
      .post(`/api/books/${pasted.id}/pages/1/annotations`)
      .send({ kind: 'highlight', color: 'yellow', startOffset: 0, endOffset: 3 })
      .expect(201);
    await agent.post('/api/review/cards').send({ annotationId: note.id }).expect(201);
    return { ...signedIn, matnId, pasted, notebook, note, onPasted };
  }

  async function download(agent: Agent) {
    const response = await agent.get('/api/backup').expect(200);
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="matn-backup-\d{4}-\d{2}-\d{2}\.json"$/);
    return JSON.parse(response.text ?? response.body.toString()) as Record<string, unknown> & { books: Array<Record<string, unknown>> };
  }

  it('downloads everything the student made, with Shamela books as references only', async () => {
    const { agent, notebook } = await student();
    const file = await download(agent);
    expect(file).toMatchObject({ format: 'matn-notetaker-backup', version: 1 });
    const shamela = file.books.find((book) => book.source === 'shamela');
    expect(shamela).toMatchObject({ shamelaBookId: MATN_BOOK_ID, pages: [] });
    expect(file.books.find((book) => book.source === 'manual')).toMatchObject({ title: 'منظومة', pages: [expect.objectContaining({ body: 'بيت أول' }), expect.anything()] });
    expect(file.books.find((book) => book.id === notebook.id)).toMatchObject({ notebookBody: '# فوائد\n\nنص **مهم**' });
    expect(file).toMatchObject({ folders: expect.any(Array), annotations: expect.any(Array), reviewCards: [expect.anything()] });
    expect((file.folders as unknown[]).length).toBe(2);
    expect((file.annotations as unknown[]).length).toBe(2);
  });

  it('previews, then restores into another account, and restoring again adds nothing', async () => {
    const owner = await student();
    const file = await download(owner.agent);
    const { agent } = await signedInAgent(testApp.app);

    const { body: preview } = await agent.post('/api/backup/preview').send(file).expect(200);
    expect(preview).toEqual({
      exportedAt: file.exportedAt,
      inFile: { folders: 2, books: 2, notebooks: 1, marks: 2, tags: 1, cards: 1 },
      alreadyHere: { folders: 0, books: 0, notebooks: 0, marks: 0, tags: 0, cards: 0 },
    });
    expect((await agent.get('/api/shelf').expect(200)).body).toEqual([]);

    const { body: result } = await agent.post('/api/backup/restore').send(file).expect(200);
    expect(result).toEqual({ added: { folders: 2, books: 2, notebooks: 1, marks: 2, tags: 1, cards: 1 }, skippedMarks: 0 });

    // The shelf comes back in its folders, with the bookmark.
    const { body: folders } = await agent.get('/api/folders').expect(200);
    const fiqh = folders.find((folder: { name: string }) => folder.name === 'الفقه');
    const hanbali = folders.find((folder: { name: string }) => folder.name === 'الحنبلي');
    expect(hanbali.parentId).toBe(fiqh.id);
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    const place = (title: string) => shelf.find((entry: { book: { title: string } }) => entry.book.title === title);
    expect(place('عمدة الفقه')).toMatchObject({ folderId: hanbali.id, lastPageIndex: 2 });
    expect(place('عمدة الفقه').book.id).toBe(owner.matnId);
    expect(place('فوائد')).toMatchObject({ folderId: fiqh.id });

    // The pasted book and notebook are copies of the restorer's own: the owner still has theirs.
    const pasted = place('منظومة').book;
    expect(pasted.id).not.toBe(owner.pasted.id);
    expect((await agent.get(`/api/books/${pasted.id}/pages/2`).expect(200)).body.body).toBe('بيت ثان');
    const notebook = place('فوائد').book;
    expect((await agent.get(`/api/notebooks/${notebook.id}`).expect(200)).body.body).toBe('# فوائد\n\nنص **مهم**');
    await owner.agent.get(`/api/notebooks/${owner.notebook.id}`).expect(200);

    // Marks come back with their tags, and the note is still a card.
    const { body: notes } = await agent.get('/api/annotations').expect(200);
    const items = notes.items ?? notes;
    expect(items).toHaveLength(2);
    const note = items.find((item: { body: string | null }) => item.body === 'أي مطهر');
    expect(note).toMatchObject({ inReview: true, tags: [expect.objectContaining({ name: 'تعريفات' })] });
    expect(note.id).not.toBe(owner.note.id);
    expect((await agent.get('/api/review/summary').expect(200)).body).toMatchObject({ total: 1 });

    const { body: again } = await agent.post('/api/backup/preview').send(file).expect(200);
    expect(again.alreadyHere).toEqual({ folders: 2, books: 1, notebooks: 0, marks: 0, tags: 1, cards: 0 });
    // Restoring into the account the file came from adds nothing at all.
    const { body: home } = await owner.agent.post('/api/backup/restore').send(file).expect(200);
    expect(home).toEqual({ added: { folders: 0, books: 0, notebooks: 0, marks: 0, tags: 0, cards: 0 }, skippedMarks: 0 });
  });

  it('brings back what was deleted, with the same ids, and nothing else twice', async () => {
    const { agent, notebook, note } = await student();
    const file = await download(agent);
    await agent.delete(`/api/notebooks/${notebook.id}`).expect(204);
    await agent.delete(`/api/annotations/${note.id}`).expect(204);

    const { body: result } = await agent.post('/api/backup/restore').send(file).expect(200);
    expect(result.added).toEqual({ folders: 0, books: 0, notebooks: 1, marks: 1, tags: 0, cards: 1 });
    expect((await agent.get(`/api/notebooks/${notebook.id}`).expect(200)).body.title).toBe('فوائد');
    const { body: page } = await agent.get(`/api/books/${note.bookId}/pages/2/annotations`).expect(200);
    expect(page.find((mark: { id: string }) => mark.id === note.id)).toMatchObject({ body: 'أي مطهر', inReview: true });
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf.filter((entry: { book: { id: string } }) => entry.book.id === notebook.id)).toHaveLength(1);
  });

  it('takes Shamela books from Shamela, never from the file, and skips marks whose page cannot be fetched', async () => {
    const owner = await student();
    const file = await download(owner.agent);
    const shamela = file.books.find((book) => book.source === 'shamela')!;
    // A doctored file: different text for the shared Shamela book, and a mark on a page Shamela does not have.
    shamela.pages = [{ pageIndex: 1, volume: null, printedPage: null, body: 'نص مزور', footnotes: null }];
    shamela.title = 'عنوان مزور';
    const annotations = file.annotations as Array<Record<string, unknown>>;
    annotations.push({ ...annotations.find((mark) => mark.bookId === shamela.id)!, id: crypto.randomUUID(), pageIndex: 99, kind: 'highlight', body: null, tagIds: [] });

    const { agent } = await signedInAgent(testApp.app);
    const { body: result } = await agent.post('/api/backup/restore').send(file).expect(200);
    expect(result.skippedMarks).toBe(1);
    expect(result.added.marks).toBe(2);
    const { body: page } = await agent.get(`/api/books/${owner.matnId}/pages/1`).expect(200);
    expect(page.body).toBe(MATN_PAGES[0]);
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf.map((entry: { book: { title: string } }) => entry.book.title)).toContain('عمدة الفقه');
    expect(shelf.map((entry: { book: { title: string } }) => entry.book.title)).not.toContain('عنوان مزور');
  });

  it('refuses a file that is not a backup, and needs a signed-in student', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/backup/preview').send({ format: 'something-else' }).expect(400);
    await agent.post('/api/backup/restore').send({ format: 'matn-notetaker-backup', version: 2 }).expect(400);
    const { agent: anonymous } = { agent: (await import('supertest')).default.agent(testApp.app.getHttpServer()) };
    await anonymous.get('/api/backup').expect(401);
  });
});
