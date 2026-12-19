import request from 'supertest';
import { createTestApp, type TestApp } from './support/test-app.js';

describe('Health (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  it('answers liveness without signing in', async () => {
    const { body } = await request(testApp.app.getHttpServer()).get('/health').expect(200);
    expect(body.status).toBe('ok');
  });

  it('reports the database in readiness', async () => {
    const { body } = await request(testApp.app.getHttpServer()).get('/ready').expect(200);
    expect(body.info.database.status).toBe('up');
  });
});
