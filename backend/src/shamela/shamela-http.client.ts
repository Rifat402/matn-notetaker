import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { ShamelaNotFoundError, ShamelaUnavailableError } from './shamela.errors.js';

/**
 * Fetches reader pages from Shamela one at a time, at most one request per
 * SHAMELA_MIN_INTERVAL_MS, with an honest user agent. Pages are stored after
 * the first read, so each page is requested from Shamela once.
 */
@Injectable()
export class ShamelaHttpClient {
  private readonly logger = new Logger(ShamelaHttpClient.name);
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(private readonly config: ConfigService<Env, true>) {}

  fetchPageHtml(shamelaBookId: number, pageIndex: number): Promise<string> {
    const next = this.queue.then(() => this.fetchPolitely(shamelaBookId, pageIndex));
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async fetchPolitely(shamelaBookId: number, pageIndex: number): Promise<string> {
    await this.waitForTurn();
    const url = new URL(`/book/${shamelaBookId}/${pageIndex}`, this.config.get('SHAMELA_BASE_URL'));
    const response = await this.request(url);
    if (response.status === 404) throw new ShamelaNotFoundError(shamelaBookId, pageIndex);
    if (!response.ok) {
      this.logger.warn('Shamela refused a page request', { status: response.status, url: url.href });
      throw new ShamelaUnavailableError(refusalReason(response.status));
    }
    return response.text();
  }

  private async request(url: URL): Promise<Response> {
    try {
      return await fetch(url, {
        headers: {
          'User-Agent': this.config.get('SHAMELA_USER_AGENT'),
          Accept: 'text/html',
          'Accept-Language': 'ar',
        },
        signal: AbortSignal.timeout(this.config.get('SHAMELA_TIMEOUT_MS')),
      });
    } catch (error) {
      throw new ShamelaUnavailableError('shamela.ws could not be reached', { cause: error });
    }
  }

  private async waitForTurn(): Promise<void> {
    const wait = this.lastRequestAt + this.config.get('SHAMELA_MIN_INTERVAL_MS') - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    this.lastRequestAt = Date.now();
  }
}

function refusalReason(status: number): string {
  return status === 403
    ? 'shamela.ws refused the request: it blocks automated access'
    : `shamela.ws answered with status ${status}`;
}
