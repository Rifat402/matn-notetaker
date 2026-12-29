import { addMatn, importMatn, MATN_PAGES } from './support/library.js';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Revision cards (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    addMatn(testApp);
  });
  afterAll(() => testApp.close());

  async function setUp() {
    const signedIn = await signedInAgent(testApp.app);
    const { agent } = signedIn;
    const bookId = await importMatn(agent);
    const { body: tag } = await agent.post('/api/tags').send({ name: 'تعريفات' }).expect(201);
    const mark = async (page: number, input: Record<string, unknown>) =>
      (await agent.post(`/api/books/${bookId}/pages/${page}/annotations`).send({ color: 'yellow', ...input }).expect(201)).body;
    // "الطَّهَارَةِ" on page 1, a note on "طَهُورٌ" on page 2, and a drawing.
    const start = MATN_PAGES[0].indexOf('الطَّهَارَةِ');
    const highlight = await mark(1, { kind: 'highlight', startOffset: start, endOffset: start + 'الطَّهَارَةِ'.length, tagIds: [tag.id] });
    const noteStart = MATN_PAGES[1].indexOf('طَهُورٌ');
    const note = await mark(2, { kind: 'note', startOffset: noteStart, endOffset: noteStart + 'طَهُورٌ'.length, body: 'أي **مطهر** لغيره' });
    const ink = await mark(1, { kind: 'ink', inkPath: 'M1 1 L2 2' });
    return { ...signedIn, bookId, tag, highlight, note, ink };
  }

  it('makes a card of a highlight and shows its passage hidden in its surroundings', async () => {
    const { agent, highlight, tag } = await setUp();
    const { body: added } = await agent.post('/api/review/cards').send({ annotationId: highlight.id }).expect(201);
    expect(added).toEqual({ added: 1, alreadyCards: 0 });
    expect((await agent.post('/api/review/cards').send({ annotationId: highlight.id }).expect(201)).body).toEqual({ added: 0, alreadyCards: 1 });

    const { body: due } = await agent.get('/api/review/due').expect(200);
    expect(due).toEqual([
      expect.objectContaining({
        annotationId: highlight.id,
        bookTitle: 'عمدة الفقه',
        pageIndex: 1,
        kind: 'highlight',
        before: 'بَابُ ',
        passage: 'الطَّهَارَةِ',
        after: ' وَالْمِيَاهِ',
        note: null,
        tags: [expect.objectContaining({ id: tag.id })],
        reps: 0,
        intervalDays: 0,
      }),
    ]);
    // The reader and the notes index know it is a card.
    const { body: page } = await agent.get(`/api/books/${highlight.bookId}/pages/1/annotations`).expect(200);
    expect(page.find((a: { id: string }) => a.id === highlight.id).inReview).toBe(true);
  });

  it('adds every highlight and note a notes filter matches, but never drawings', async () => {
    const { agent } = await setUp();
    const { body } = await agent.post('/api/review/cards').send({ filter: {} }).expect(201);
    expect(body).toEqual({ added: 2, alreadyCards: 0 });
    const { body: noteOnly } = await agent.post('/api/review/cards').send({ filter: { q: 'مطهر' } }).expect(201);
    expect(noteOnly).toEqual({ added: 0, alreadyCards: 1 });
  });

  it('refuses drawings and other students’ marks', async () => {
    const { agent, ink, highlight } = await setUp();
    await agent.post('/api/review/cards').send({ annotationId: ink.id }).expect(400);
    const other = await signedInAgent(testApp.app);
    await other.agent.post('/api/review/cards').send({ annotationId: highlight.id }).expect(404);
    await agent.post('/api/review/cards').send({ annotationId: highlight.id }).expect(201);
    await other.agent.post(`/api/review/cards/${highlight.id}/answer`).send({ grade: 'good' }).expect(404);
    await other.agent.delete(`/api/review/cards/${highlight.id}`).expect(404);
    expect((await other.agent.get('/api/review/summary').expect(200)).body).toMatchObject({ due: 0, total: 0 });
  });

  it('schedules a known card for later and a forgotten one for the same sitting', async () => {
    const { agent, highlight, note } = await setUp();
    await agent.post('/api/review/cards').send({ filter: {} }).expect(201);
    expect((await agent.get('/api/review/summary').expect(200)).body).toEqual({ due: 2, total: 2, nextDueAt: null });

    const { body: known } = await agent.post(`/api/review/cards/${highlight.id}/answer`).send({ grade: 'good' }).expect(200);
    expect(known).toMatchObject({ reps: 1, intervalDays: 1 });
    expect(Date.parse(known.dueAt) - Date.now()).toBeGreaterThan(23 * 3600_000);

    const { body: forgotten } = await agent.post(`/api/review/cards/${note.id}/answer`).send({ grade: 'again' }).expect(200);
    expect(forgotten).toMatchObject({ reps: 0, intervalDays: 0, note: 'أي **مطهر** لغيره' });

    const { body: summary } = await agent.get('/api/review/summary').expect(200);
    expect(summary).toMatchObject({ due: 0, total: 2 });
    expect(Date.parse(summary.nextDueAt) - Date.now()).toBeLessThan(11 * 60_000);
    expect((await agent.get('/api/review/due').expect(200)).body).toEqual([]);
    await agent.post(`/api/review/cards/${note.id}/answer`).send({ grade: 'perfect' }).expect(400);
  });

  it('reviews one deck at a time: a book, or a tag', async () => {
    const { agent, tag, highlight } = await setUp();
    await agent.post('/api/review/cards').send({ filter: {} }).expect(201);
    const { body: tagged } = await agent.get('/api/review/due').query({ tagId: tag.id }).expect(200);
    expect(tagged.map((card: { annotationId: string }) => card.annotationId)).toEqual([highlight.id]);
    expect((await agent.get('/api/review/summary').query({ tagId: tag.id }).expect(200)).body).toMatchObject({ due: 1, total: 1 });
  });

  it('stops revising a card when it is removed, or its mark is deleted', async () => {
    const { agent, highlight, note } = await setUp();
    await agent.post('/api/review/cards').send({ filter: {} }).expect(201);
    await agent.delete(`/api/review/cards/${highlight.id}`).expect(204);
    await agent.delete(`/api/review/cards/${highlight.id}`).expect(404);
    await agent.delete(`/api/annotations/${note.id}`).expect(204);
    expect((await agent.get('/api/review/summary').expect(200)).body).toMatchObject({ total: 0 });
  });
});
