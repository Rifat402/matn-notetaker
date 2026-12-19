import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { ShamelaHttpClient } from './shamela-http.client.js';
import { ShamelaNotFoundError, ShamelaUnavailableError } from './shamela.errors.js';

const settings: Partial<Env> = {
  SHAMELA_BASE_URL: 'https://shamela.test',
  SHAMELA_USER_AGENT: 'TestAgent/1.0',
  SHAMELA_TIMEOUT_MS: 1000,
  SHAMELA_MIN_INTERVAL_MS: 0,
};
const config = { get: (key: keyof Env) => settings[key] } as unknown as ConfigService<Env, true>;

describe('ShamelaHttpClient', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let client: ShamelaHttpClient;

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    client = new ShamelaHttpClient(config);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('requests the reader page with an honest user agent', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>', { status: 200 }));
    await expect(client.fetchPageHtml(9771, 3)).resolves.toBe('<html></html>');
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.href).toBe('https://shamela.test/book/9771/3');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('TestAgent/1.0');
  });

  it('maps a 404 to ShamelaNotFoundError', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 404 }));
    await expect(client.fetchPageHtml(1, 1)).rejects.toBeInstanceOf(ShamelaNotFoundError);
  });

  it('maps a refusal to ShamelaUnavailableError that says the site blocks automated access', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 403 }));
    const failure = client.fetchPageHtml(1, 1);
    await expect(failure).rejects.toBeInstanceOf(ShamelaUnavailableError);
    await expect(failure).rejects.toThrow('blocks automated access');
  });

  it('maps a network failure to ShamelaUnavailableError', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(client.fetchPageHtml(1, 1)).rejects.toBeInstanceOf(ShamelaUnavailableError);
  });

  it('keeps serving requests after a failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    fetchMock.mockResolvedValueOnce(new Response('ok', { status: 200 }));
    await expect(client.fetchPageHtml(1, 1)).rejects.toThrow();
    await expect(client.fetchPageHtml(1, 2)).resolves.toBe('ok');
  });
});
