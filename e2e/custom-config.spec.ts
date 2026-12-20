import { expect, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

test.describe('Tech Radar Custom Integration Config', () => {
  test('mounts under basePath, applies catppuccin-mocha locked dark theme, and hides search/toggle/feed', async ({
    page,
    request,
  }) => {
    const errors = trackRuntimeErrors(page);

    // Locked dark theme ignores light OS preference and localStorage='light'
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => {
      localStorage.setItem('theme', 'light');
    });

    const response = await page.goto('/techradar/');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('Custom Radar');
    await expect(page.locator('h1')).toHaveText('Platform Tech Radar');

    // Omitted `site` in astro.config.mjs safely omits canonical/og:url without crashing
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);

    // Logo in public/logo.svg loads cleanly even when basePath is set
    const logoImg = page.locator('header img');
    await expect(logoImg).toHaveAttribute('src', '/logo.svg');
    const logoLoaded = await logoImg.evaluate(
      (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
    );
    expect(logoLoaded).toBe(true);

    // Theme toggle & search disabled
    await expect(page.locator('#theme-toggle')).toHaveCount(0);
    await expect(page.locator('#radar-search')).toHaveCount(0);

    // Feed disabled (no <link rel="alternate"> and /techradar/feed.xml is 404)
    await expect(
      page.locator('link[rel="alternate"][type="application/rss+xml"]'),
    ).toHaveCount(0);
    const feedRes = await request.get('/techradar/feed.xml');
    expect(feedRes.status()).toBe(404);

    // Locked dark mode + Catppuccin Mocha palette (#1e1e2e -> rgb(30, 30, 46))
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveClass(/is-dark/);
    const bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bgColor).toBe('rgb(30, 30, 46)');

    // Custom HTML footer and text-only social link (no @iconify-json/lucide required)
    const footer = page.locator('footer');
    await expect(footer.locator('strong')).toHaveText('Platform Team');
    await expect(footer.locator('a[aria-label="Portal"]')).toHaveText('Portal');

    // All internal links prefixed with /techradar/
    await expect(page.locator('a.nav-link')).toHaveAttribute('href', '/techradar/');
    const dockerDotLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Docker"]'),
    });
    await expect(dockerDotLink).toHaveAttribute(
      'href',
      '/techradar/technology/platforms/docker/',
    );

    // Navigate via radar dot and verify editing link + basePath breadcrumbs
    await dockerDotLink.click();
    await expect(page).toHaveURL(/\/techradar\/technology\/platforms\/docker\/$/);

    await expect(page.locator('nav a', { hasText: 'Tech Radar' })).toHaveAttribute(
      'href',
      '/techradar/',
    );
    await expect(page.locator('nav a', { hasText: 'Platforms' })).toHaveAttribute(
      'href',
      '/techradar/segments/platforms/',
    );
    await expect(page.locator('.edit-link')).toHaveAttribute(
      'href',
      'https://github.com/example/radar/edit/main/segments/platforms/docker.md',
    );
    await expect(page.locator('.related-link')).toHaveAttribute(
      'href',
      '/techradar/technology/platforms/podman/',
    );

    // Segment page under basePath
    await page.locator('nav a', { hasText: 'Platforms' }).click();
    await expect(page).toHaveURL(/\/techradar\/segments\/platforms\/$/);
    await expect(page.locator('.tech-card', { hasText: 'Podman' })).toHaveAttribute(
      'href',
      '/techradar/technology/platforms/podman/',
    );

    // Custom 404 route under basePath
    const sub404 = await page.goto('/techradar/404/');
    expect(sub404?.status()).toBe(200);
    await expect(page.locator('.back-link')).toHaveAttribute('href', '/techradar/');

    errors.assertClean();
  });
});
