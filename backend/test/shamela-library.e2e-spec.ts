import request from 'supertest';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Shamela library search (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(() => testApp.close());

  it('needs a session', async () => {
    await request(testApp.app.getHttpServer()).get('/api/shamela/library').expect(401);
  });

  it('says no library is available when the server reads shamela.ws', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body } = await agent.get('/api/shamela/library').expect(200);
    expect(body).toEqual({ available: false, items: [] });
  });

  it('searches the downloaded books of a local library', async () => {
    testApp.catalog.useLibrary([
      { shamelaBookId: 11371, title: 'متن الآجرومية', author: 'ابن آجروم' },
      { shamelaBookId: 28107, title: 'الموطأ', author: 'مالك بن أنس' },
    ]);
    const { agent } = await signedInAgent(testApp.app);
    const { body } = await agent.get('/api/shamela/library').query({ q: '  الآجرومية ' }).expect(200);
    expect(body).toEqual({ available: true, items: [{ shamelaBookId: 11371, title: 'متن الآجرومية', author: 'ابن آجروم' }] });
    expect(testApp.catalog.queries.at(-1)).toBe('الآجرومية');
  });

  it('rejects an overly long query', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.get('/api/shamela/library').query({ q: 'ا'.repeat(201) }).expect(400);
  });
});
