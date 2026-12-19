import type TestAgent from 'supertest/lib/agent.js';
import type { TestApp } from './test-app.js';

export const MATN_BOOK_ID = 1001;
export const MATN_PAGES = ['بَابُ الطَّهَارَةِ وَالْمِيَاهِ', 'الْمَاءُ طَهُورٌ لَا يُنَجِّسُهُ شَيْءٌ'];

export function addMatn(testApp: TestApp): void {
  testApp.shamela.addBook(MATN_BOOK_ID, { title: 'عمدة الفقه', author: 'ابن قدامة', pages: MATN_PAGES });
}

/** Imports the shared test matn for this student and returns its id. */
export async function importMatn(agent: TestAgent): Promise<string> {
  const { body } = await agent.post('/api/imports/shamela').send({ reference: String(MATN_BOOK_ID) }).expect(201);
  return body.id as string;
}
