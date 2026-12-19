import { addMatn, importMatn } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Annotations and the notes index (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  it('highlights a passage, writes a tagged margin note and draws ink on a page', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const pageUrl = `/api/books/${bookId}/pages/1/annotations`;
    const { body: tag } = await agent.post('/api/tags').send({ name: 'طهارة' }).expect(201);

    const { body: highlight } = await agent
      .post(pageUrl)
      .send({ kind: 'highlight', color: 'yellow', startOffset: 0, endOffset: 5 })
      .expect(201);
    expect(highlight).toMatchObject({
      bookId,
      pageIndex: 1,
      kind: 'highlight',
      startOffset: 0,
      endOffset: 5,
      body: null,
      inkPath: null,
      tags: [],
    });

    const { body: note } = await agent
      .post(pageUrl)
      .send({ kind: 'note', color: 'blue', startOffset: 6, endOffset: 17, body: 'تعريف الطهارة', tagIds: [tag.id] })
      .expect(201);
    expect(note.tags).toEqual([{ id: tag.id, name: 'طهارة' }]);

    await agent.post(pageUrl).send({ kind: 'ink', color: 'red', inkPath: 'M10 10 L200 220' }).expect(201);

    const { body: onPage } = await agent.get(pageUrl).expect(200);
    expect(onPage.map((a: { kind: string }) => a.kind)).toEqual(['highlight', 'note', 'ink']);

    const { body: shelf } = await agent.get('/api/shelf').expect(200);
    expect(shelf[0].annotationCount).toBe(3);
    const { body: tags } = await agent.get('/api/tags').expect(200);
    expect(tags[0].annotationCount).toBe(1);
  });

  it('rejects ranges past the end of the page and malformed shapes', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const pageUrl = `/api/books/${bookId}/pages/1/annotations`;
    await agent.post(pageUrl).send({ kind: 'highlight', color: 'yellow', startOffset: 0, endOffset: 9999 }).expect(400);
    await agent.post(pageUrl).send({ kind: 'highlight', color: 'yellow', startOffset: 4, endOffset: 2 }).expect(400);
    await agent.post(pageUrl).send({ kind: 'ink', color: 'red', inkPath: '<svg onload=alert(1)>' }).expect(400);
  });

  it("refuses another student's tags", async () => {
    const { agent: stranger } = await signedInAgent(testApp.app);
    const { body: foreignTag } = await stranger.post('/api/tags').send({ name: 'x' }).expect(201);
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    await agent
      .post(`/api/books/${bookId}/pages/1/annotations`)
      .send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 3, tagIds: [foreignTag.id] })
      .expect(400);
  });

  it('edits the note, its colour and its tags, then deletes it', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const bookId = await importMatn(agent);
    const { body: tag } = await agent.post('/api/tags').send({ name: 'فائدة' }).expect(201);
    const { body: created } = await agent
      .post(`/api/books/${bookId}/pages/1/annotations`)
      .send({ kind: 'underline', color: 'green', startOffset: 0, endOffset: 4 })
      .expect(201);

    const { body: updated } = await agent
      .patch(`/api/annotations/${created.id}`)
      .send({ color: 'pink', body: 'قيد مهم', tagIds: [tag.id] })
      .expect(200);
    expect(updated).toMatchObject({ color: 'pink', body: 'قيد مهم', tags: [{ name: 'فائدة' }] });

    const { body: cleared } = await agent
      .patch(`/api/annotations/${created.id}`)
      .send({ body: '', tagIds: [] })
      .expect(200);
    expect(cleared).toMatchObject({ body: null, tags: [] });

    await agent.patch(`/api/annotations/${created.id}`).send({}).expect(400);
    await agent.delete(`/api/annotations/${created.id}`).expect(204);
    await agent.delete(`/api/annotations/${created.id}`).expect(404);
  });

  it("hides one student's annotations from another", async () => {
    const { agent: owner } = await signedInAgent(testApp.app);
    const bookId = await importMatn(owner);
    const { body: annotation } = await owner
      .post(`/api/books/${bookId}/pages/1/annotations`)
      .send({ kind: 'highlight', color: 'yellow', startOffset: 0, endOffset: 4 })
      .expect(201);

    const { agent: stranger } = await signedInAgent(testApp.app);
    await importMatn(stranger);
    const { body: strangerPage } = await stranger.get(`/api/books/${bookId}/pages/1/annotations`).expect(200);
    expect(strangerPage).toEqual([]);
    await stranger.patch(`/api/annotations/${annotation.id}`).send({ color: 'red' }).expect(404);
    await stranger.delete(`/api/annotations/${annotation.id}`).expect(404);
  });

  describe('the notes index', () => {
    it('searches notes and marked passages without regard to harakat', async () => {
      const { agent } = await signedInAgent(testApp.app);
      const bookId = await importMatn(agent);
      await agent
        .post(`/api/books/${bookId}/pages/2/annotations`)
        .send({ kind: 'highlight', color: 'yellow', startOffset: 0, endOffset: 16 })
        .expect(201);
      await agent
        .post(`/api/books/${bookId}/pages/1/annotations`)
        .send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 4, body: 'Definition of purity' })
        .expect(201);

      const { body: byQuote } = await agent.get('/api/annotations').query({ q: 'الماء طهور' }).expect(200);
      expect(byQuote.items).toHaveLength(1);
      expect(byQuote.items[0]).toMatchObject({
        quote: 'الْمَاءُ طَهُورٌ',
        bookTitle: 'عمدة الفقه',
        pageIndex: 2,
        printedPage: 6,
      });

      const { body: byNote } = await agent.get('/api/annotations').query({ q: 'PURITY' }).expect(200);
      expect(byNote.items.map((item: { body: string }) => item.body)).toEqual(['Definition of purity']);
    });

    it('folds hamza and alef maqsura the way students type', async () => {
      const { agent } = await signedInAgent(testApp.app);
      const bookId = await importMatn(agent);
      await agent
        .post(`/api/books/${bookId}/pages/1/annotations`)
        .send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 4, body: 'يرجع إلى آخر الباب' })
        .expect(201);
      const { body } = await agent.get('/api/annotations').query({ q: 'الي اخر' }).expect(200);
      expect(body.items).toHaveLength(1);
      const { body: none } = await agent.get('/api/annotations').query({ q: 'لا يوجد' }).expect(200);
      expect(none.items).toHaveLength(0);
    });

    it('filters by book, tag and kind', async () => {
      const { agent } = await signedInAgent(testApp.app);
      const bookId = await importMatn(agent);
      const { body: manual } = await agent
        .post('/api/imports/manual')
        .send({ title: 'Notes', text: 'some text here' })
        .expect(201);
      const { body: tag } = await agent.post('/api/tags').send({ name: 'review' }).expect(201);
      await agent
        .post(`/api/books/${bookId}/pages/1/annotations`)
        .send({ kind: 'note', color: 'blue', startOffset: 0, endOffset: 3, body: 'a', tagIds: [tag.id] })
        .expect(201);
      await agent
        .post(`/api/books/${manual.id}/pages/1/annotations`)
        .send({ kind: 'highlight', color: 'green', startOffset: 0, endOffset: 4 })
        .expect(201);

      const count = async (query: Record<string, string>) =>
        (await agent.get('/api/annotations').query(query).expect(200)).body.items.length;
      expect(await count({})).toBe(2);
      expect(await count({ bookId })).toBe(1);
      expect(await count({ tagId: tag.id })).toBe(1);
      expect(await count({ kind: 'highlight' })).toBe(1);
      expect(await count({ kind: 'ink' })).toBe(0);
    });

    it('pages newest first with a cursor', async () => {
      const { agent } = await signedInAgent(testApp.app);
      const bookId = await importMatn(agent);
      for (let offset = 0; offset < 5; offset += 1) {
        await agent
          .post(`/api/books/${bookId}/pages/1/annotations`)
          .send({ kind: 'note', color: 'blue', startOffset: offset, endOffset: offset + 1, body: `n${offset}` })
          .expect(201);
      }
      const first = (await agent.get('/api/annotations').query({ limit: 2 }).expect(200)).body;
      expect(first.items.map((i: { body: string }) => i.body)).toEqual(['n4', 'n3']);
      const second = (await agent.get('/api/annotations').query({ limit: 2, cursor: first.nextCursor }).expect(200)).body;
      expect(second.items.map((i: { body: string }) => i.body)).toEqual(['n2', 'n1']);
      const third = (await agent.get('/api/annotations').query({ limit: 2, cursor: second.nextCursor }).expect(200)).body;
      expect(third.items.map((i: { body: string }) => i.body)).toEqual(['n0']);
      expect(third.nextCursor).toBeNull();
      await agent.get('/api/annotations').query({ cursor: 'garbage' }).expect(400);
    });
  });
});
