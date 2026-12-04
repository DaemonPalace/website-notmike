import { test, expect, type Page } from '@playwright/test';

// Media (art, previews) is not in git, so CI builds have none: ignore /media/ misses unless
// MEDIA_REQUIRED is set (deploy smoke tests, where the environment's media must be there).
const mediaRequired = !!process.env.MEDIA_REQUIRED;

function watch(page: Page, baseURL: string) {
  const site = new URL(baseURL).origin;
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`js error: ${e.message}`));
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.origin !== site) return; // third parties (Spotify, Google Fonts)
    if (r.status() >= 400 && (mediaRequired || !url.pathname.startsWith('/media/'))) {
      problems.push(`${r.status()} ${url.pathname}`);
    }
  });
  return problems;
}

test('homepage loads without errors or missing files', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/NotMike/);
  await expect(page.locator('.info h1')).toHaveText('FANTASMAS');
  expect(problems).toEqual([]);
});

test('menu tag and Spotify drawer open', async ({ page }) => {
  await page.goto('/');
  await page.locator('.tag button').click();
  await expect(page.locator('.tag')).toHaveClass(/open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tag')).not.toHaveClass(/open/);
  await page.locator('.listen button').click({ force: true });
  await expect(page.locator('.listen')).toHaveClass(/open/);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`follows the device ${scheme} setting, switch flips it and is remembered`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    const html = page.locator('html');
    const other = scheme === 'dark' ? 'light' : 'dark';
    await expect(html).toHaveAttribute('data-theme', scheme);
    await page.locator('.theme-toggle').click();
    await expect(html).toHaveAttribute('data-theme', other);
    await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-checked', String(other === 'dark'));
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', other);
  });
}
