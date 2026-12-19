import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Tags (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('creates, lists, renames and deletes tags', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: tag } = await agent.post('/api/tags').send({ name: '  فقه ' }).expect(201);
    expect(tag).toEqual({ id: expect.any(String), name: 'فقه' });
    await agent.post('/api/tags').send({ name: 'Usul' }).expect(201);
    const { body: renamed } = await agent.patch(`/api/tags/${tag.id}`).send({ name: 'الفقه' }).expect(200);
    expect(renamed.name).toBe('الفقه');
    const { body: tags } = await agent.get('/api/tags').expect(200);
    expect(tags.map((t: { name: string }) => t.name)).toEqual(['Usul', 'الفقه']);
    expect(tags[0].annotationCount).toBe(0);
    await agent.delete(`/api/tags/${tag.id}`).expect(204);
    await agent.delete(`/api/tags/${tag.id}`).expect(404);
  });

  it('refuses duplicate names regardless of case', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.post('/api/tags').send({ name: 'Hadith' }).expect(201);
    await agent.post('/api/tags').send({ name: 'hadith' }).expect(409);
  });

  it("keeps each student's tags private", async () => {
    const { agent: owner } = await signedInAgent(testApp.app);
    const { agent: stranger } = await signedInAgent(testApp.app);
    const { body: tag } = await owner.post('/api/tags').send({ name: 'Nahw' }).expect(201);
    await stranger.post('/api/tags').send({ name: 'Nahw' }).expect(201);
    await stranger.patch(`/api/tags/${tag.id}`).send({ name: 'Mine' }).expect(404);
    await stranger.delete(`/api/tags/${tag.id}`).expect(404);
  });
});
