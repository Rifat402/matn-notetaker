import { http, HttpResponse } from 'msw';
import { server } from '../../test/server';
import { ApiError, apiRequest, buildUrl, isUnauthorized } from './http';

describe('buildUrl', () => {
  it('prefixes the API and drops empty query values', () => {
    expect(buildUrl('/annotations', { q: 'الطهارة', bookId: undefined, tagId: '', limit: 30 })).toBe(
      '/api/annotations?q=%D8%A7%D9%84%D8%B7%D9%87%D8%A7%D8%B1%D8%A9&limit=30',
    );
  });
});

describe('apiRequest', () => {
  it('sends JSON and parses the answer', async () => {
    server.use(http.post('/api/tags', async ({ request }) => HttpResponse.json({ id: 't', ...(await request.json() as object) })));
    await expect(apiRequest('/tags', { method: 'POST', body: { name: 'fiqh' } })).resolves.toEqual({ id: 't', name: 'fiqh' });
  });

  it('resolves 204 answers to undefined', async () => {
    server.use(http.delete('/api/tags/t', () => new HttpResponse(null, { status: 204 })));
    await expect(apiRequest('/tags/t', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('turns error bodies into an ApiError with every message', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json({ statusCode: 400, message: ['email: Invalid email', 'password: Too small'] }, { status: 400 }),
      ),
    );
    const error = await apiRequest('/auth/register', { method: 'POST', body: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).messages).toEqual(['email: Invalid email', 'password: Too small']);
    expect(isUnauthorized(error)).toBe(false);
  });

  it('copes with error answers that are not JSON', async () => {
    server.use(http.get('/api/shelf', () => new HttpResponse('Bad gateway', { status: 502 })));
    const error = (await apiRequest('/shelf').catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect(error.message).toBe('Request failed with status 502');
  });
});
