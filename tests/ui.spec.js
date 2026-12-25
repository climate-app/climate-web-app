import { test, expect } from '@playwright/test';

test('homepage and sample report are navigable and responsive', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('What will your home');
    await expect(page.getByRole('button', { name: 'Explore my climate' })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
    await page.screenshot({ path: testInfo.outputPath('homepage.png'), fullPage: true });
    await page.getByRole('link', { name: 'Explore a sample report' }).click();
    await expect(page.getByText('Sample data only.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Annual mean temperature' })).toBeVisible();
    await page.getByText('Very high', { exact: true }).click();
    await expect(page.getByText('Projected mean · RCP 8.5').first()).toBeVisible();
    await expect(page.getByText('Projected mean · RCP 4.5').first()).toBeHidden();
    await page.getByText('View yearly trends').first().click();
    await page.getByText('View data table').first().click();
    await expect(page.getByRole('table').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
    await page.screenshot({ path: testInfo.outputPath('sample-report.png'), fullPage: true });
});

test('address suggestions can be selected and are invalidated when edited', async ({ page }) => {
    await page.route('**/api/addresses', route => route.fulfill({ json: { results: [{ id: 'GANSW12345', label: 'Example Road, NSW' }] } }));
    await page.goto('/');
    const input = page.getByRole('combobox');
    await input.fill('Example');
    await expect(page.getByRole('option', { name: 'Example Road, NSW' })).toBeVisible();
    await input.press('ArrowDown'); await input.press('Enter');
    await expect(input).toHaveValue('Example Road, NSW');
    await expect(page.getByRole('button', { name: 'Explore my climate' })).toBeEnabled();
    await input.fill('Another place');
    await expect(page.getByRole('button', { name: 'Explore my climate' })).toBeDisabled();
});
