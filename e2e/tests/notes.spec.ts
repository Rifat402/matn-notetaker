import { expect, importStubBook, selectInMatn, test } from '../support/fixtures';

test.describe('The notes index', () => {
  test.beforeEach(async ({ page, student: _student }) => {
    await importStubBook(page);
    await page.getByRole('button', { name: 'Next page' }).click();
    await selectInMatn(page, 'وَأَقْسَامُهُ ثَلَاثَةٌ');
    await page.getByRole('button', { name: /Add note/ }).click();
    const note = page.getByRole('article', { name: 'Margin note' });
    await note.getByLabel('Note').fill('Noun, verb and particle');
    // The note's words are saved when it loses focus; the tests then leave the page, so wait for that save.
    const saved = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && /^\/api\/annotations\//.test(new URL(response.url()).pathname) && response.ok(),
    );
    await note.getByLabel('Add a tag').fill('nahw');
    await saved;
    await note.getByLabel('Add a tag').press('Enter');
    await expect(note.getByRole('list', { name: 'Tags' })).toContainText('nahw');
  });

  test('finds a note by its vowelless passage and opens it in the book', async ({ page }) => {
    await page.getByRole('link', { name: 'Notes', exact: true }).click();
    await page.getByLabel('Search notes').fill('واقسامه ثلاثة');
    await expect(page).toHaveURL(/q=/);
    await expect(page.getByText('Noun, verb and particle')).toBeVisible();

    await page.getByLabel('Search notes').fill('باب الإعراب');
    await expect(page.getByRole('heading', { name: 'No notes found' })).toBeVisible();
    await page.getByLabel('Search notes').fill('واقسامه ثلاثة');

    await page.getByRole('link', { name: /page 2/ }).click();
    await expect(page).toHaveURL(/\/pages\/2$/);
  });

  test('filters by tag and exports a PDF', async ({ page }) => {
    await page.goto('/notes');
    await page.getByRole('button', { name: /^nahw/ }).click();
    await expect(page.getByText('Noun, verb and particle')).toBeVisible();

    await page.getByRole('button', { name: 'Export PDF' }).click();
    await page.getByLabel(/Annotated pages/).check();
    // The PDF opens in a new tab. Headless browsers have no PDF viewer and save it instead,
    // so the test checks that a tab opened and that what the server made is a real PDF.
    const popupPromise = page.waitForEvent('popup');
    const exportPromise = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/exports/notes.pdf');
    await page.getByRole('button', { name: 'Open PDF' }).click();
    await popupPromise;

    const response = await exportPromise;
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    const pdf = await response.body();
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(5_000);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});
