import type TestAgent from 'supertest/lib/agent.js';
import { addMatn, importMatn } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

/** The id of the book's (only) place on the shelf. */
async function entryOf(agent: TestAgent, bookId: string): Promise<string> {
  const { body } = await agent.get('/api/shelf').expect(200);
  return body.find((entry: { book: { id: string } }) => entry.book.id === bookId).id as string;
}

describe('Folders on the shelf (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  it('creates, renames and lists folders, refusing duplicate names regardless of case', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: folder } = await agent.post('/api/folders').send({ name: '  الفقه ' }).expect(201);
    expect(folder).toEqual({ id: expect.any(String), name: 'الفقه', parentId: null });
    await agent.post('/api/folders').send({ name: 'Nahw' }).expect(201);
    await agent.post('/api/folders').send({ name: 'nahw' }).expect(409);
    await agent.patch(`/api/folders/${folder.id}`).send({ name: 'Fiqh' }).expect(200);
    const { body: folders } = await agent.get('/api/folders').expect(200);
    expect(folders).toEqual([
      { id: folder.id, name: 'Fiqh', parentId: null, bookCount: 0 },
      { id: expect.any(String), name: 'Nahw', parentId: null, bookCount: 0 },
    ]);
  });

  it('files a book in a folder, takes it out, and keeps it on the shelf when the folder goes', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const { body: folder } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);

    await agent.put(`/api/shelf/entries/${await entryOf(agent, bookId)}/folder`).send({ folderId: folder.id }).expect(204);
    let { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf[0].folderId).toBe(folder.id);
    const { body: folders } = await agent.get('/api/folders').expect(200);
    expect(folders[0].bookCount).toBe(1);

    await agent.put(`/api/shelf/entries/${await entryOf(agent, bookId)}/folder`).send({ folderId: null }).expect(204);
    ({ body: shelf } = await agent.get('/api/shelf').expect(200));
    expect(shelf[0].folderId).toBeNull();

    await agent.put(`/api/shelf/entries/${await entryOf(agent, bookId)}/folder`).send({ folderId: folder.id }).expect(204);
    await agent.delete(`/api/folders/${folder.id}`).expect(204);
    await agent.delete(`/api/folders/${folder.id}`).expect(404);
    ({ body: shelf } = await agent.get('/api/shelf').expect(200));
    expect(shelf).toEqual([expect.objectContaining({ folderId: null })]);
  });

  it('nests folders, keeping names unique only among siblings', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: hanbali } = await agent.post('/api/folders').send({ name: 'Hanbali', parentId: fiqh.id }).expect(201);
    expect(hanbali.parentId).toBe(fiqh.id);
    await agent.post('/api/folders').send({ name: 'hanbali', parentId: fiqh.id }).expect(409);
    await agent.post('/api/folders').send({ name: 'Hanbali' }).expect(201);
    await agent.post('/api/folders').send({ name: 'X', parentId: '00000000-0000-4000-8000-000000000000' }).expect(400);
  });

  it('moves folders between parents but never into themselves or their subfolders', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: hanbali } = await agent.post('/api/folders').send({ name: 'Hanbali', parentId: fiqh.id }).expect(201);
    const { body: zad } = await agent.post('/api/folders').send({ name: 'Zad', parentId: hanbali.id }).expect(201);
    const { body: nahw } = await agent.post('/api/folders').send({ name: 'Nahw' }).expect(201);

    await agent.patch(`/api/folders/${fiqh.id}`).send({ parentId: fiqh.id }).expect(400);
    await agent.patch(`/api/folders/${fiqh.id}`).send({ parentId: zad.id }).expect(400);
    await agent.patch(`/api/folders/${fiqh.id}`).send({}).expect(400);

    const { body: moved } = await agent.patch(`/api/folders/${hanbali.id}`).send({ parentId: nahw.id, name: 'Hanbali fiqh' }).expect(200);
    expect(moved).toEqual({ id: hanbali.id, name: 'Hanbali fiqh', parentId: nahw.id });
    await agent.patch(`/api/folders/${hanbali.id}`).send({ parentId: null }).expect(200);
    const { body: folders } = await agent.get('/api/folders').expect(200);
    expect(folders.find((f: { id: string }) => f.id === hanbali.id).parentId).toBeNull();
  });

  it('deletes a folder with its subfolders, leaving their books on the shelf', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const { body: fiqh } = await agent.post('/api/folders').send({ name: 'Fiqh' }).expect(201);
    const { body: hanbali } = await agent.post('/api/folders').send({ name: 'Hanbali', parentId: fiqh.id }).expect(201);
    await agent.put(`/api/shelf/entries/${await entryOf(agent, bookId)}/folder`).send({ folderId: hanbali.id }).expect(204);
    await agent.delete(`/api/folders/${fiqh.id}`).expect(204);
    expect((await agent.get('/api/folders').expect(200)).body).toEqual([]);
    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf).toEqual([expect.objectContaining({ folderId: null })]);
  });

  it("keeps each student's folders private", async () => {
    const { agent: owner } = await signedInAgent(testApp.app);
    const { agent: stranger } = await signedInAgent(testApp.app);
    const { body: folder } = await owner.post('/api/folders').send({ name: 'Usul' }).expect(201);
    const bookId = await importMatn(stranger);
    await stranger.put(`/api/shelf/entries/${await entryOf(stranger, bookId)}/folder`).send({ folderId: folder.id }).expect(400);
    await stranger.patch(`/api/folders/${folder.id}`).send({ name: 'Mine' }).expect(404);
    const { body: own } = await stranger.post('/api/folders').send({ name: 'Own' }).expect(201);
    await stranger.post('/api/folders').send({ name: 'Inside', parentId: folder.id }).expect(400);
    await stranger.patch(`/api/folders/${own.id}`).send({ parentId: folder.id }).expect(400);
    await stranger.delete(`/api/folders/${folder.id}`).expect(404);
    expect((await stranger.get('/api/folders').expect(200)).body).toEqual([expect.objectContaining({ id: own.id })]);
  });

  it('answers 404 when moving a place on the shelf that does not exist', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: folder } = await agent.post('/api/folders').send({ name: 'Hadith' }).expect(201);
    await agent.put('/api/shelf/entries/00000000-0000-4000-8000-000000000000/folder').send({ folderId: folder.id }).expect(404);
  });
});
