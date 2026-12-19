import { test as base, expect, type Page } from '@playwright/test';

/** The book the Shamela stub serves: three pages of al-Ajurrumiyya. */
export const STUB_BOOK = { reference: 'https://shamela.ws/book/1', title: 'متن الآجرومية' };

interface Student {
  email: string;
  password: string;
  displayName: string;
}

let counter = 0;

/** Each test gets its own freshly registered, signed-in student. */
export const test = base.extend<{ student: Student }>({
  student: async ({ page }, use, testInfo) => {
    counter += 1;
    const student = {
      email: `e2e-${testInfo.workerIndex}-${counter}-${Date.now()}@example.com`,
      password: 'correct horse battery',
      displayName: 'Talib',
    };
    const response = await page.request.post('/api/auth/register', { data: student });
    expect(response.status()).toBe(201);
    await use(student);
  },
});

export { expect };

/** Imports the stub book through the UI and lands on its first page. */
export async function importStubBook(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Add a matn' }).click();
  await page.getByLabel('Shamela book link or number').fill(STUB_BOOK.reference);
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page).toHaveURL(/\/books\/[\w-]+\/pages\/1$/);
  await expect(page.getByTestId('matn')).toContainText('بسم الله');
}

/**
 * Selects the first occurrence of `text` on the page and releases the mouse,
 * exactly what a drag across the words ends with.
 */
export async function selectInMatn(page: Page, text: string) {
  await page.getByTestId('matn').evaluate((matn, target) => {
    const walker = document.createTreeWalker(matn, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const index = node.textContent!.indexOf(target);
      if (index === -1) continue;
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + target.length);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      matn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      return;
    }
    throw new Error(`"${target}" is not on the page`);
  }, text);
}
