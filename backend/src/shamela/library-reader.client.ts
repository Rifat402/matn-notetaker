import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ShamelaLibraryBookDto } from '@matn/contracts';
import { z } from 'zod';
import type { Env } from '../config/env.schema.js';
import type { ShamelaPage, ShamelaTocNode } from './shamela-page.js';
import { ShamelaNotFoundError, ShamelaUnavailableError } from './shamela.errors.js';

const REQUEST_TIMEOUT_MS = 30_000;
const SEARCH_LIMIT = 30;

const tocNodeSchema: z.ZodType<ShamelaTocNode> = z.lazy(() =>
  z.object({ title: z.string(), pageIndex: z.number().int().min(1), children: z.array(tocNodeSchema) }),
);

const pageSchema = z.object({
  shamelaBookId: z.number().int(),
  pageIndex: z.number().int().min(1),
  title: z.string().min(1),
  author: z.object({ shamelaAuthorId: z.number().int().nullable(), name: z.string() }).nullable(),
  publisher: z.string().nullable(),
  pageCount: z.number().int().min(1),
  volume: z.string().nullable(),
  printedPage: z.number().int().nullable(),
  body: z.string(),
  footnotes: z.string().nullable(),
  toc: z.array(tocNodeSchema),
}) satisfies z.ZodType<ShamelaPage>;

const pagesSchema = z.object({ pages: z.array(pageSchema) });

const searchSchema = z.object({
  items: z.array(z.object({ shamelaBookId: z.number().int(), title: z.string(), author: z.string().nullable() })),
});

/**
 * Talks to the library-reader service, which reads the student's local
 * Shamela 4 library. Responses are validated: the backend trusts nothing it
 * did not check.
 */
@Injectable()
export class LibraryReaderClient {
  private readonly logger = new Logger(LibraryReaderClient.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async fetchPage(shamelaBookId: number, pageIndex: number): Promise<ShamelaPage> {
    const response = await this.get(`/books/${shamelaBookId}/pages/${pageIndex}`);
    if (response.status === 404) throw new ShamelaNotFoundError(shamelaBookId, pageIndex);
    return this.parse(pageSchema, await this.readJson(response));
  }

  /** Consecutive pages, as many as the reader sends (it stops at the end of the book). */
  async fetchPages(shamelaBookId: number, from: number, count: number): Promise<ShamelaPage[]> {
    const params = new URLSearchParams({ from: String(from), count: String(count) });
    const response = await this.get(`/books/${shamelaBookId}/pages?${params.toString()}`);
    if (response.status === 404) throw new ShamelaNotFoundError(shamelaBookId, from);
    return this.parse(pagesSchema, await this.readJson(response)).pages;
  }

  async searchBooks(query: string): Promise<ShamelaLibraryBookDto[]> {
    const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT) });
    const response = await this.get(`/books?${params.toString()}`);
    return this.parse(searchSchema, await this.readJson(response)).items;
  }

  private async get(path: string): Promise<Response> {
    const url = new URL(path, this.config.get('SHAMELA_LIBRARY_URL'));
    try {
      return await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (error) {
      throw new ShamelaUnavailableError('the local Shamela library reader is not running', { cause: error });
    }
  }

  private parse<T>(schema: z.ZodType<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    this.logger.error('The library reader sent an unexpected answer', { issues: result.error.issues.slice(0, 3) });
    throw new ShamelaUnavailableError('the local Shamela library sent an unexpected answer');
  }

  private async readJson(response: Response): Promise<unknown> {
    if (!response.ok) {
      this.logger.warn('The library reader failed', { status: response.status, url: response.url });
      throw new ShamelaUnavailableError('the local Shamela library could not be read');
    }
    return response.json();
  }
}
