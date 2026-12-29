import { expect, importStubBook, selectInMatn, test } from '../support/fixtures';

test.describe('The notes index', () => {
  test.beforeEach(async ({ page, student: _student }) => {
    await importStubBook(page);
    await page.getByRole('button', { name: 'Next page' }).click();
    await selectInMatn(page, 'وَأَقْسَامُهُ ثَلَاثَةٌ');
    await page.getByRole('button', { name: /Add note/ }).click();
    const note = page.getByRole('article', { name: 'Margin note' });
    await note.getByLabel('Note').fill('Noun, verb and particle');
    await note.getByLabel('Add a tag').fill('nahw');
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
    // The PDF opens in a new tab, in the browser's viewer.
    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Open PDF' }).click();
    const popup = await popupPromise;
    await popup.waitForURL(/^blob:/);

    const pdf = await popup.evaluate(async () => {
      const bytes = new Uint8Array(await (await fetch(location.href)).arrayBuffer());
      return { start: new TextDecoder().decode(bytes.subarray(0, 5)), length: bytes.byteLength };
    });
    expect(pdf.start).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(5_000);
  });
});
