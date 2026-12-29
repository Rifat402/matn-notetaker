import { addMatn, importMatn, MATN_BOOK_ID } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

interface Entry {
  id: string;
  folderId: string | null;
  lastPageIndex: number;
  lastReadAt: string | null;
  book: { id: string };
}

describe('The same book in several folders (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  async function setUp() {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: term } = await agent.post('/api/folders').send({ name: 'Term 1' }).expect(201);
    const shelf = async () => (await agent.get('/api/shelf').expect(200)).body as Entry[];
    return { agent, bookId, fiqh, term, shelf };
  }

  it('puts a book in as many folders as the student likes, once in each', async () => {
    const { agent, bookId, fiqh, term, shelf } = await setUp();
    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(201);
    const { body: added } = await agent.post('/api/shelf/entries').send({ bookId, folderId: term.id }).expect(201);
    expect(added).toEqual({ id: expect.any(String) });
    const places = (await shelf()).map((entry) => entry.folderId);
    expect(places).toHaveLength(3);
    expect(new Set(places)).toEqual(new Set([fiqh.id, term.id, null]));

    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(409);
    await agent.post('/api/shelf/entries').send({ bookId, folderId: null }).expect(409);
  });

  it('refuses to move a copy into a folder that already holds the book', async () => {
    const { agent, bookId, fiqh, shelf } = await setUp();
    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(201);
    const loose = (await shelf()).find((entry) => entry.folderId === null)!;
    await agent.put(`/api/shelf/entries/${loose.id}/folder`).send({ folderId: fiqh.id }).expect(409);
  });

  it('removes one copy and leaves the others, or the whole book at once', async () => {
    const { agent, bookId, fiqh, term, shelf } = await setUp();
    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(201);
    await agent.post('/api/shelf/entries').send({ bookId, folderId: term.id }).expect(201);
    const loose = (await shelf()).find((entry) => entry.folderId === null)!;
    await agent.delete(`/api/shelf/entries/${loose.id}`).expect(204);
    await agent.delete(`/api/shelf/entries/${loose.id}`).expect(404);
    expect(await shelf()).toHaveLength(2);

    await agent.delete(`/api/shelf/${bookId}`).expect(204);
    expect(await shelf()).toEqual([]);
  });

  it('shares one reading position between every copy', async () => {
    const { agent, bookId, fiqh, shelf } = await setUp();
    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(201);
    expect((await shelf()).map((entry) => entry.lastReadAt)).toEqual([null, null]);
    const before = Date.now();
    await agent.patch(`/api/shelf/${bookId}`).send({ lastPageIndex: 2 }).expect(204);
    const entries = await shelf();
    expect(entries.map((entry) => entry.lastPageIndex)).toEqual([2, 2]);
    // When it was last read, for sorting the shelf by recently read.
    for (const entry of entries) expect(Date.parse(entry.lastReadAt!)).toBeGreaterThanOrEqual(before - 1000);
  });

  it('does not add a loose copy when an imported book already sits in a folder', async () => {
    const { agent, bookId, fiqh, shelf } = await setUp();
    const loose = (await shelf())[0];
    await agent.put(`/api/shelf/entries/${loose.id}/folder`).send({ folderId: fiqh.id }).expect(204);
    await importMatn(agent);
    expect((await shelf()).map((entry) => entry.folderId)).toEqual([fiqh.id]);
    await agent.put(`/api/shelf/${bookId}`).expect(204);
    expect(await shelf()).toHaveLength(1);
  });

  it("keeps students' shelves apart", async () => {
    const { agent, bookId, fiqh } = await setUp();
    const { agent: stranger } = await signedInAgent(testApp.app);
    await stranger.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(400);
    const { body: entries } = await agent.get('/api/shelf').expect(200);
    await stranger.delete(`/api/shelf/entries/${entries[0].id}`).expect(404);
    await stranger.put(`/api/shelf/entries/${entries[0].id}/folder`).send({ folderId: null }).expect(404);
  });

  it('deletes a folder holding a book that is also elsewhere, keeping one copy', async () => {
    const { agent, bookId, fiqh, term, shelf } = await setUp();
    // Loose and in Fiqh: deleting Fiqh leaves the loose copy alone.
    await agent.post('/api/shelf/entries').send({ bookId, folderId: fiqh.id }).expect(201);
    await agent.delete(`/api/folders/${fiqh.id}`).expect(204);
    expect((await shelf()).map((entry) => entry.folderId)).toEqual([null]);

    // Only in two subfolders of Term 1: deleting Term 1 puts one copy back on the shelf.
    const { body: a } = await agent.post('/api/folders').send({ name: 'A', parentId: term.id }).expect(201);
    const { body: b } = await agent.post('/api/folders').send({ name: 'B', parentId: term.id }).expect(201);
    const [loose] = await shelf();
    await agent.put(`/api/shelf/entries/${loose.id}/folder`).send({ folderId: a.id }).expect(204);
    await agent.post('/api/shelf/entries').send({ bookId, folderId: b.id }).expect(201);
    await agent.delete(`/api/folders/${term.id}`).expect(204);
    expect((await shelf()).map((entry) => entry.folderId)).toEqual([null]);
  });

  it('imports into the place the student is looking at, even when the book is already in another folder', async () => {
    const { agent, fiqh, shelf } = await setUp();
    const [loose] = await shelf();
    await agent.put(`/api/shelf/entries/${loose.id}/folder`).send({ folderId: fiqh.id }).expect(204);
    const importInto = (folderId: string | null) =>
      agent.post('/api/imports/shamela').send({ reference: String(MATN_BOOK_ID), folderId }).expect(201);

    // On the main page (the top of the shelf): a second copy, beside the one in Fiqh.
    await importInto(null);
    expect(new Set((await shelf()).map((entry) => entry.folderId))).toEqual(new Set([fiqh.id, null]));
    // Into places that already hold it: nothing changes, and nothing fails.
    await importInto(null);
    await importInto(fiqh.id);
    expect(await shelf()).toHaveLength(2);
    // Without a place, as before: it is on the shelf already, so nothing is added.
    await agent.post('/api/imports/shamela').send({ reference: String(MATN_BOOK_ID) }).expect(201);
    expect(await shelf()).toHaveLength(2);
  });

  it("refuses to import into someone else's folder", async () => {
    const { body: strangersFolder } = await (await signedInAgent(testApp.app)).agent.post('/api/folders').send({ name: 'Theirs' }).expect(201);
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/imports/shamela').send({ reference: String(MATN_BOOK_ID), folderId: strangersFolder.id }).expect(400);
  });
});
