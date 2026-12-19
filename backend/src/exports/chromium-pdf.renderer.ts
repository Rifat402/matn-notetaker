import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import puppeteer, { type Browser } from 'puppeteer-core';
import type { Env } from '../config/env.schema.js';
import { PdfRenderer } from './pdf-renderer.js';

const FOOTER = `<div style="width:100%;font-size:8pt;color:#888;text-align:center;font-family:serif">
<span class="pageNumber"></span> / <span class="totalPages"></span></div>`;

/**
 * Prints HTML with headless Chromium, which shapes Arabic script correctly.
 * The page runs without JavaScript or network access: it only ever lays out
 * the document we generated.
 */
@Injectable()
export class ChromiumPdfRenderer extends PdfRenderer implements OnApplicationShutdown {
  private readonly logger = new Logger(ChromiumPdfRenderer.name);
  private browser: Promise<Browser> | null = null;

  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  async render(html: string): Promise<Uint8Array> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request', (request) => void (request.url().startsWith('data:') ? request.continue() : request.abort()));
      await page.setContent(html, { waitUntil: 'load' });
      return await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: FOOTER,
      });
    } finally {
      await page.close();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    const browser = await this.browser?.catch(() => null);
    await browser?.close();
  }

  private getBrowser(): Promise<Browser> {
    this.browser ??= this.launch();
    return this.browser;
  }

  private launch(): Promise<Browser> {
    const launching = puppeteer.launch({
      executablePath: this.config.get('CHROMIUM_PATH'),
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
    });
    launching
      .then((browser) => browser.on('disconnected', () => (this.browser = null)))
      .catch((error: unknown) => {
        this.logger.error('Chromium failed to start', { error: String(error) });
        this.browser = null;
      });
    return launching;
  }
}
