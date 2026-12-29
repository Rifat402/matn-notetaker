import type { Page } from '@playwright/test';
import { expect, importStubBook, selectInMatn, STUB_BOOK, test } from '../support/fixtures';

test.describe('Reading and annotating a matn', () => {
  test('imports a book from Shamela and turns its pages', async ({ page, student: _student }) => {
    await importStubBook(page);
    await expect(page.getByRole('heading', { name: STUB_BOOK.title })).toBeVisible();

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page).toHaveURL(/\/pages\/2$/);
    await expect(page.getByTestId('matn')).toContainText('الكَلَامُ هُوَ اللَّفْظُ');
    await expect(page.getByText('(١) أي: بالقصد.')).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pages\/3$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/pages\/2$/);

    await page.getByRole('button', { name: '☰ Contents' }).click();
    await page.getByRole('navigation', { name: 'Table of contents' }).getByRole('link', { name: 'باب الإعراب' }).click();
    await expect(page).toHaveURL(/\/pages\/3$/);

    await page.getByRole('link', { name: '← Shelf' }).click();
    await expect(page.getByText('Page 3 of 3')).toBeVisible();
  });

  test('highlights with the highlighter and keeps it after a reload', async ({ page, student: _student }) => {
    await importStubBook(page);
    await page.getByRole('button', { name: 'Highlighter' }).click();
    await page.getByRole('radio', { name: 'green' }).first().click();
    // The mark shows before the server has it, so wait for the save before reloading.
    const saved = savedMark(page);
    await selectInMatn(page, 'الرحمن');

    const mark = page.locator('[data-testid="matn"] .mark-highlight');
    await expect(mark).toHaveText('الرحمن');
    await saved;
    await page.reload();
    await expect(mark).toHaveText('الرحمن');
  });

  test('writes a tagged margin note beside a passage', async ({ page, student: _student }) => {
    await importStubBook(page);
    await page.getByRole('button', { name: 'Next page' }).click();
    await selectInMatn(page, 'اللَّفْظُ المُرَكَّبُ');
    await page.getByRole('button', { name: /Add note/ }).click();

    const note = page.getByRole('article', { name: 'Margin note' });
    await expect(note.getByLabel('Note')).toBeFocused();
    await note.getByLabel('Note').fill('أي: المركب تركيبا إسناديا');
    await note.getByLabel('Add a tag').fill('تعريفات');
    await note.getByLabel('Add a tag').press('Enter');
    await expect(note.getByRole('list', { name: 'Tags' })).toContainText('تعريفات');

    await page.reload();
    // A saved note shows as formatted text, and opens for editing when clicked.
    await expect(page.getByRole('article', { name: 'Margin note' }).getByRole('button', { name: 'أي: المركب تركيبا إسناديا' })).toBeVisible();
  });

  test('draws with the pen and erases the stroke', async ({ page, student: _student }) => {
    await importStubBook(page);
    // Exact: "Open this page as PDF" contains "pen" too.
    await page.getByRole('button', { name: 'Pen', exact: true }).click();
    const paper = page.getByRole('article', { name: 'Book page' });
    const box = (await paper.boundingBox())!;
    const saved = savedMark(page);
    await page.mouse.move(box.x + 100, box.y + 120);
    await page.mouse.down();
    for (let step = 1; step <= 10; step += 1) await page.mouse.move(box.x + 100 + step * 20, box.y + 120 + step * 5);
    await page.mouse.up();

    const stroke = page.getByTestId('ink-stroke');
    await expect(stroke).toHaveCount(1);
    await saved;
    await page.reload();
    await expect(stroke).toHaveCount(1);

    await page.getByRole('button', { name: 'Eraser', exact: true }).click();
    await stroke.click({ force: true });
    await expect(stroke).toHaveCount(0);
  });

  test('pastes a matn by hand when it is not on Shamela', async ({ page, student: _student }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '+ Add a matn' }).click();
    await page.getByRole('tab', { name: 'Paste text' }).click();
    await page.getByLabel('Title').fill('الأربعون النووية');
    await page.getByLabel('Text').fill('الحديث الأول: إنما الأعمال بالنيات\n---\nالحديث الثاني: حديث جبريل');
    await page.getByRole('button', { name: 'Add to shelf' }).click();
    await expect(page.getByTestId('matn')).toContainText('إنما الأعمال بالنيات');
    await expect(page.getByText('/ 2')).toBeVisible();
  });
});

/** Settles when the server has stored a new mark: the page shows one before that. */
function savedMark(page: Page) {
  return page.waitForResponse((response) => response.request().method() === 'POST' && /\/annotations$/.test(new URL(response.url()).pathname) && response.ok());
}
