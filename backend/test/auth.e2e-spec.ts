import request from 'supertest';
import { createTestApp, type TestApp } from './support/test-app.js';

describe('Auth (API)', () => {
  let testApp: TestApp;
  const credentials = { email: 'Talib@Example.com', password: 'correct horse battery' };

  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(() => testApp.close());

  const server = () => testApp.app.getHttpServer();

  it('registers, sets an httpOnly strict session cookie and normalises the email', async () => {
    const response = await request(server())
      .post('/api/auth/register')
      .send({ ...credentials, displayName: 'Talib' })
      .expect(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      email: 'talib@example.com',
      displayName: 'Talib',
    });
    expect(response.body).not.toHaveProperty('passwordHash');
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toContain('matn_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('answers 409 for an email that is already registered', async () => {
    await request(server())
      .post('/api/auth/register')
      .send({ ...credentials, email: 'talib@example.com', displayName: 'Again' })
      .expect(409);
  });

  it('rejects weak registrations with field messages', async () => {
    const { body } = await request(server())
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'short', displayName: '' })
      .expect(400);
    expect(body.message).toEqual(
      expect.arrayContaining([expect.stringMatching(/^email/), expect.stringMatching(/^password/)]),
    );
  });

  it('signs in with the right password and reads the current user', async () => {
    const agent = request.agent(server());
    await agent.post('/api/auth/sign-in').send(credentials).expect(200);
    const { body } = await agent.get('/api/auth/me').expect(200);
    expect(body.email).toBe('talib@example.com');
  });

  it('answers a wrong password and an unknown email the same way', async () => {
    const wrongPassword = await request(server())
      .post('/api/auth/sign-in')
      .send({ ...credentials, password: 'wrong password!' })
      .expect(401);
    const unknownEmail = await request(server())
      .post('/api/auth/sign-in')
      .send({ ...credentials, email: 'nobody@example.com' })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('signs out by clearing the cookie', async () => {
    const agent = request.agent(server());
    await agent.post('/api/auth/sign-in').send(credentials).expect(200);
    await agent.post('/api/auth/sign-out').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('protects every other route', async () => {
    await request(server()).get('/api/shelf').expect(401);
    await request(server()).get('/api/annotations').expect(401);
  });

  it('rejects a forged session cookie', async () => {
    await request(server())
      .get('/api/auth/me')
      .set('Cookie', 'matn_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged')
      .expect(401);
  });
});
