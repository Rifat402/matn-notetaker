import { expect, test } from '@playwright/test';

test.describe('Accounts', () => {
  test('a new student registers, signs out and signs back in', async ({ page }) => {
    const email = `register-${Date.now()}@example.com`;
    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.getByRole('link', { name: 'Create an account' }).click();

    await page.getByLabel('Name').fill('Abdullah');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('correct horse battery');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'My shelf' })).toBeVisible();
    await expect(page.getByText('Abdullah')).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in$/);

    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('correct horse battery');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'My shelf' })).toBeVisible();
  });

  test('a wrong password is refused', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
  });
});
