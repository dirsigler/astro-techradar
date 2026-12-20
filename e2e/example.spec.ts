import { expect, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

test.describe('Tech Radar Example App', () => {
  test('renders home page structure, SEO metadata, filter bar, ring descriptions, and footer', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('demo.techradar.irsigler.dev');
    await expect(page.locator('h1')).toHaveText('Tech Radar Demo');
    await expect(
      page.getByText(
        'An overview of the technologies, frameworks, processes, and languages we use and evaluate.',
      ),
    ).toBeVisible();

    // SEO & RSS head tags
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://demo.techradar.irsigler.dev/',
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'demo.techradar.irsigler.dev',
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    await expect(
      page.locator('link[rel="alternate"][type="application/rss+xml"]'),
    ).toHaveAttribute('href', '/feed.xml');

    // Navbar controls
    await expect(page.locator('#radar-search')).toBeVisible();
    await expect(page.locator('#search-kbd')).toBeVisible();
    await expect(page.locator('#theme-toggle')).toBeVisible();

    // Filter buttons: All + 4 segments + 4 rings (active tag filter chip hidden initially)
    await expect(page.locator('.filter-btn:visible')).toHaveCount(9);
    await expect(page.locator('#active-tag-filter')).toBeHidden();
    await expect(page.locator('.filter-btn[data-filter="all"]')).toHaveClass(/active/);
    for (const seg of ['Cloud', 'Frameworks', 'Processes', 'Development Languages']) {
      await expect(
        page.locator('#filter-bar button', { hasText: seg }),
      ).toBeVisible();
    }
    for (const ring of ['Adopt', 'Trial', 'Assess', 'Hold']) {
      await expect(
        page.locator('#filter-bar button[data-type="ring"]', { hasText: ring }),
      ).toBeVisible();
    }

    // Ring descriptions grid
    await expect(page.locator('.ring-desc')).toHaveCount(4);
    for (const ring of ['Adopt', 'Trial', 'Assess', 'Hold']) {
      await expect(
        page.locator('.ring-desc-label', { hasText: ring }),
      ).toBeVisible();
    }

    // Footer + social icon rendered by astro-icon
    const footer = page.locator('footer');
    await expect(footer).toContainText('Dennis Irsigler');
    await expect(footer.locator('a', { hasText: 'Dennis Irsigler' })).toHaveAttribute(
      'href',
      'https://github.com/dirsigler/astro-techradar',
    );
    await expect(footer).toContainText('MIT License');
    await expect(footer).toContainText('Built with Astro');
    const githubLink = footer.locator('a[aria-label="GitHub"]');
    await expect(githubLink).toHaveAttribute(
      'href',
      'https://github.com/dirsigler/astro-techradar',
    );
    await expect(githubLink.locator('svg')).toBeVisible();

    errors.assertClean();
  });

  test('renders SVG radar geometry, ring bands, movement markers, and legend accurately', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto('/');

    const svg = page.locator('.radar-container svg');
    await expect(svg).toBeVisible();
    await expect(svg).toHaveAttribute('viewBox', '0 0 800 800');

    const svgBox = await svg.boundingBox();
    expect(svgBox).not.toBeNull();
    expect(svgBox!.width).toBeGreaterThan(200);
    expect(svgBox!.height).toBeGreaterThan(200);

    // SVG labels for rings and segments (including multiline "Development Languages")
    for (const label of ['Adopt', 'Trial', 'Assess', 'Hold', 'Cloud', 'Frameworks', 'Processes']) {
      await expect(svg.locator('text', { hasText: label }).first()).toBeVisible();
    }
    const devLangText = svg.locator('text', { hasText: 'Development' });
    await expect(devLangText.locator('tspan')).toHaveCount(2);

    // 56 technologies in example/
    const dots = svg.locator('.radar-dot');
    await expect(dots).toHaveCount(56);

    // Verify all dots fall inside the radar circle and within their ring band
    const ringBounds: Record<string, [number, number]> = {
      adopt: [0, 100],
      trial: [100, 200],
      assess: [200, 300],
      hold: [300, 400],
    };
    const dotMetrics = await dots.evaluateAll((elements) =>
      elements.map((el) => ({
        title: el.getAttribute('data-title'),
        ring: el.getAttribute('data-ring'),
        cx: Number(el.getAttribute('cx')),
        cy: Number(el.getAttribute('cy')),
      })),
    );
    for (const d of dotMetrics) {
      const dist = Math.hypot(d.cx - 400, d.cy - 400);
      const [minR, maxR] = ringBounds[d.ring!];
      expect(dist, `${d.title} radius ${dist} in ${d.ring}`).toBeGreaterThanOrEqual(minR);
      expect(dist, `${d.title} radius ${dist} in ${d.ring}`).toBeLessThanOrEqual(maxR);
    }

    // Moved indicators rendered inside SVG links for moved=1 (Astro) and moved=-1 (Vagrant)
    const astroLink = svg.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Astro"]'),
    });
    await expect(astroLink.locator('polygon')).toHaveCount(1);
    const vagrantLink = svg.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Vagrant"]'),
    });
    await expect(vagrantLink.locator('polygon')).toHaveCount(1);

    // Legend matches 56 technologies across 4 segment columns
    await expect(page.locator('.legend-heading')).toHaveCount(4);
    await expect(page.locator('.legend-row')).toHaveCount(56);

    // Within Cloud column (order 1 -> first .legend-grid), rings appear in Adopt -> Trial -> Assess -> Hold order
    const cloudColumn = page.locator('.legend-grid').first();
    const cloudRings = await cloudColumn
      .locator('.legend-row')
      .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-ring')));
    const ringRank: Record<string, number> = { adopt: 0, trial: 1, assess: 2, hold: 3 };
    expect(cloudRings.length).toBe(14);
    for (let i = 1; i < cloudRings.length; i++) {
      expect(ringRank[cloudRings[i]!]).toBeGreaterThanOrEqual(ringRank[cloudRings[i - 1]!]);
    }

    errors.assertClean();
  });

  test('supports radar hover tooltips, keyboard navigation, and click navigation', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto('/');

    const tooltip = page.locator('#radar-tooltip');
    await expect(tooltip).toBeHidden();

    const kubernetesDot = page.locator('.radar-dot[data-title="Kubernetes"]');
    await kubernetesDot.dispatchEvent('mouseenter');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText('Kubernetes (adopt)');

    await kubernetesDot.dispatchEvent('mouseleave');
    await expect(tooltip).toBeHidden();

    // Keyboard navigation across radar dots
    const svg = page.locator('.radar-container svg');
    const firstLink = svg.locator('.radar-link').first();
    await firstLink.focus();
    await expect(tooltip).toBeVisible();
    const firstTitle = await firstLink.locator('.radar-dot').getAttribute('data-title');
    await expect(tooltip).toContainText(firstTitle!);

    await svg.press('ArrowRight');
    const secondTitle = await page.evaluate(
      () => document.activeElement?.querySelector('.radar-dot')?.getAttribute('data-title'),
    );
    expect(secondTitle).toBeTruthy();
    expect(secondTitle).not.toBe(firstTitle);
    await expect(tooltip).toContainText(secondTitle!);

    await svg.press('ArrowLeft');
    const backToFirst = await page.evaluate(
      () => document.activeElement?.querySelector('.radar-dot')?.getAttribute('data-title'),
    );
    expect(backToFirst).toBe(firstTitle);

    await svg.press('Escape');
    await expect(tooltip).toBeHidden();

    // Clicking dot navigates to technology page
    await kubernetesDot.click();
    await expect(page).toHaveURL(/\/technology\/cloud\/kubernetes\/$/);
    await expect(page.locator('h1')).toContainText('Kubernetes');

    errors.assertClean();
  });

  test('filters dots and legend by segment and ring, and skips hidden dots in keyboard nav', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto('/');

    const cloudBtn = page.locator('.filter-btn[data-type="segment"][data-filter="cloud"]');
    const holdBtn = page.locator('.filter-btn[data-type="ring"][data-filter="hold"]');
    const allBtn = page.locator('.filter-btn[data-filter="all"]');

    const kubernetesLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Kubernetes"]'),
    });
    const reactLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="React"]'),
    });
    const kubernetesRow = page.locator('.legend-row', { hasText: 'Kubernetes' });
    const reactRow = page.locator('.legend-row', { hasText: 'React' });

    // Segment filter: Cloud
    await cloudBtn.click();
    await expect(cloudBtn).toHaveClass(/active/);
    await expect(kubernetesLink).toHaveCSS('opacity', '1');
    await expect(kubernetesLink).toHaveAttribute('tabindex', '0');
    await expect(reactLink).toHaveCSS('opacity', '0.1');
    await expect(reactLink).toHaveAttribute('tabindex', '-1');
    await expect(kubernetesRow).toHaveCSS('opacity', '1');
    await expect(reactRow).toHaveCSS('opacity', '0.15');
    await expect(reactRow).toHaveAttribute('tabindex', '-1');

    // Keyboard navigation only focuses visible (cloud) dots when filtered
    const firstCloudLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-segment="cloud"]'),
    }).first();
    await firstCloudLink.focus();
    await page.locator('.radar-container svg').press('ArrowRight');
    const focusedSegment = await page.evaluate(
      () => document.activeElement?.querySelector('.radar-dot')?.getAttribute('data-segment'),
    );
    expect(focusedSegment).toBe('cloud');

    // Clicking active filter button again toggles back to All
    await cloudBtn.click();
    await expect(allBtn).toHaveClass(/active/);
    await expect(reactLink).toHaveCSS('opacity', '1');
    await expect(reactRow).toHaveCSS('opacity', '1');

    // Ring filter: Hold
    await holdBtn.click();
    await expect(holdBtn).toHaveClass(/active/);
    const vagrantLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Vagrant"]'),
    });
    await expect(vagrantLink).toHaveCSS('opacity', '1');
    await expect(kubernetesLink).toHaveCSS('opacity', '0.1');

    // Clicking All restores everything
    await allBtn.click();
    await expect(allBtn).toHaveClass(/active/);
    await expect(kubernetesLink).toHaveCSS('opacity', '1');
    await expect(kubernetesRow).toHaveCSS('opacity', '1');

    errors.assertClean();
  });

  test('supports live search by title/tag/segment, keyboard shortcut, and ?q= query parameter', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto('/');

    const searchInput = page.locator('#radar-search');
    const searchKbd = page.locator('#search-kbd');

    // Cmd/Ctrl+K focuses search and hides kbd badge
    const shortcut = process.platform === 'darwin' ? 'Meta+k' : 'Control+k';
    await page.keyboard.press(shortcut);
    await expect(searchInput).toBeFocused();
    await expect(searchKbd).toBeHidden();

    // Escape blurs and restores kbd badge when empty
    await searchInput.press('Escape');
    await expect(searchInput).not.toBeFocused();
    await expect(searchKbd).toBeVisible();

    // Search by tag ("gitops" matches Argo CD, dims Kubernetes)
    await searchInput.fill('gitops');
    const argoLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Argo CD"]'),
    });
    const kubernetesLink = page.locator('.radar-link', {
      has: page.locator('.radar-dot[data-title="Kubernetes"]'),
    });
    await expect(argoLink).toHaveCSS('opacity', '1');
    await expect(kubernetesLink).toHaveCSS('opacity', '0.1');
    await expect(page.locator('.legend-row', { hasText: 'Argo CD' })).toHaveCSS('opacity', '1');
    await expect(page.locator('.legend-row', { hasText: 'Kubernetes' })).toHaveCSS(
      'opacity',
      '0.15',
    );

    // Clicking a filter button clears search input
    await page.locator('.filter-btn[data-type="segment"][data-filter="cloud"]').click();
    await expect(searchInput).toHaveValue('');
    await expect(kubernetesLink).toHaveCSS('opacity', '1');

    // Loading with ?q=docker pre-applies search filter
    await page.goto('/?q=docker');
    await expect(searchInput).toHaveValue('docker');
    await expect(
      page.locator('.radar-link', { has: page.locator('.radar-dot[data-title="Docker"]') }),
    ).toHaveCSS('opacity', '1');
    await expect(
      page.locator('.radar-link', { has: page.locator('.radar-dot[data-title="React"]') }),
    ).toHaveCSS('opacity', '0.1');

    errors.assertClean();
  });

  test('toggles color theme, persists across reload, and respects system preference', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');

    const html = page.locator('html');
    const toggleBtn = page.locator('#theme-toggle');

    await expect(html).not.toHaveClass(/is-dark/);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(lightBg).toBe('rgb(255, 255, 255)');

    // Toggle light -> dark
    await toggleBtn.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveClass(/is-dark/);
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(darkBg).toBe('rgb(15, 23, 42)');

    // Persists across reload
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveClass(/is-dark/);

    // Toggle explicit dark -> back to system (light)
    await toggleBtn.click();
    await expect(html).not.toHaveAttribute('data-theme');
    await expect(html).not.toHaveClass(/is-dark/);

    // System dark preference without stored override
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await expect(html).toHaveClass(/is-dark/);

    // Toggle system dark -> explicit light
    await toggleBtn.click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(html).not.toHaveClass(/is-dark/);

    errors.assertClean();
  });

  test('renders all segment pages and navigates to technology detail cards', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    for (const [slug, title] of [
      ['cloud', 'Cloud'],
      ['frameworks', 'Frameworks'],
      ['processes', 'Processes'],
      ['development-languages', 'Development Languages'],
    ]) {
      const res = await page.goto(`/segments/${slug}/`);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toContainText(title);
    }

    await page.goto('/segments/cloud/');
    await expect(page.locator('nav a', { hasText: 'Tech Radar' })).toHaveAttribute('href', '/');
    await expect(page.locator('.prose')).toContainText('Cloud platforms');

    // Ring headings present and cards link to technology pages
    await expect(page.locator('section h2', { hasText: 'Adopt' })).toBeVisible();
    const k8sCard = page.locator('.tech-card', { hasText: 'Kubernetes' });
    await expect(k8sCard).toBeVisible();
    await k8sCard.click();
    await expect(page).toHaveURL(/\/technology\/cloud\/kubernetes\/$/);

    errors.assertClean();
  });

  test('renders technology detail pages with owner, sorted links, tags, history, and manual + auto related items', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    // Rich entry: Kubernetes (linked owner, docs+repo+community links, tags, history, manual+auto related)
    await page.goto('/technology/cloud/kubernetes/');
    await expect(page.locator('h1')).toContainText('Kubernetes');
    await expect(page.locator('article header .ring-badge')).toHaveText('Adopt');

    // Breadcrumb
    await expect(page.locator('main nav a', { hasText: 'Tech Radar' })).toHaveAttribute('href', '/');
    await expect(page.locator('main nav a', { hasText: 'Cloud' })).toHaveAttribute(
      'href',
      '/segments/cloud/',
    );

    // Owner with URL
    const ownerLink = page.locator('.owner-link');
    await expect(ownerLink).toHaveText('Platform Engineering');
    await expect(ownerLink).toHaveAttribute(
      'href',
      'https://github.com/orgs/example/teams/platform-engineering',
    );

    // Links sorted in order: docs -> repo -> community
    const linkTexts = await page.locator('.tech-link').allInnerTexts();
    expect(linkTexts.map((t) => t.trim())).toEqual([
      'Documentation',
      'GitHub',
      'Kubernetes Slack',
    ]);

    // Tags — clicking a tag pill filters the radar on /?tag=...
    const tagTexts = await page.locator('.tag-pill').allInnerTexts();
    expect(tagTexts.map((t) => t.trim())).toEqual([
      '#cloud-native',
      '#containers',
      '#infrastructure',
    ]);
    const cloudNativeTag = page.locator('.tag-pill').first();
    await expect(cloudNativeTag).toHaveAttribute('href', '/?tag=cloud-native');
    await cloudNativeTag.click();
    await expect(page).toHaveURL(/\/\?tag=cloud-native$/);
    const activeTagChip = page.locator('#active-tag-filter');
    await expect(activeTagChip).toBeVisible();
    await expect(activeTagChip).toHaveClass(/active/);
    await expect(activeTagChip).toContainText('#cloud-native');
    await expect(
      page.locator('.radar-link', { has: page.locator('.radar-dot[data-title="Kubernetes"]') }),
    ).toHaveCSS('opacity', '1');
    await expect(
      page.locator('.radar-link', { has: page.locator('.radar-dot[data-title="Docker"]') }),
    ).toHaveCSS('opacity', '0.1');
    await activeTagChip.click();
    await expect(activeTagChip).toBeHidden();
    await expect(
      page.locator('.radar-link', { has: page.locator('.radar-dot[data-title="Docker"]') }),
    ).toHaveCSS('opacity', '1');

    // Return to Kubernetes to verify remaining sections
    await page.goto('/technology/cloud/kubernetes/');

    // History sorted newest-first
    const historyDates = await page.locator('.history-timeline time').allInnerTexts();
    expect(historyDates).toEqual(['2025-01', '2023-06', '2022-09']);

    // Related includes manual (Helm, Argo CD) + auto-suggested (Docker shares 2 tags)
    const relatedNames = await page.locator('.related-link').allInnerTexts();
    expect(relatedNames).toEqual(['Helm', 'Argo CD', 'Docker']);

    // Editing disabled in example/astro.config.mjs
    await expect(page.locator('.edit-link')).toHaveCount(0);

    // Entry with plain-text owner (no URL) and links sorted docs -> website
    await page.goto('/technology/frameworks/react/');
    await expect(page.locator('.owner-link')).toHaveCount(0);
    await expect(page.locator('article header')).toContainText('Frontend Guild');
    const reactLinks = await page.locator('.tech-link').allInnerTexts();
    expect(reactLinks.map((t) => t.trim())).toEqual(['React Docs', 'Website']);

    // Movement indicators
    await page.goto('/technology/frameworks/astro/');
    await expect(page.locator('h1 [title="Moved in"]')).toBeVisible();

    await page.goto('/technology/cloud/vagrant/');
    await expect(page.locator('h1 [title="Moved out"]')).toBeVisible();

    errors.assertClean();
  });

  test('serves valid RSS feed, sitemap, and responsive mobile layout without broken links', async ({
    page,
    request,
  }) => {
    const errors = trackRuntimeErrors(page);

    // RSS feed
    const feedRes = await request.get('/feed.xml');
    expect(feedRes.status()).toBe(200);
    expect(feedRes.headers()['content-type']).toContain('xml');
    const feedXml = await feedRes.text();
    expect(feedXml).toContain('<rss version="2.0"');
    expect(feedXml).toContain('<title>Tech Radar Demo</title>');
    expect(feedXml).toContain('<title>Kubernetes — Adopt</title>');
    expect(feedXml).toContain(
      '<link>https://demo.techradar.irsigler.dev/technology/cloud/kubernetes/</link>',
    );
    expect(feedXml).toContain('<pubDate>');

    // Sitemap
    const sitemapRes = await request.get('/sitemap-index.xml');
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain('sitemap-0.xml');

    // Mobile viewport has zero horizontal overflow across entire page (including navbar)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.locator('.radar-container svg')).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Check internal links from home page return 200
    const internalHrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((els) => Array.from(new Set(els.map((el) => el.getAttribute('href')!))));
    expect(internalHrefs.length).toBeGreaterThan(50);
    for (const href of internalHrefs) {
      const res = await request.get(href);
      expect(res.status(), `Expected 200 for ${href}`).toBe(200);
    }

    errors.assertClean();
  });

  test('renders custom 404 page and links back to radar', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const notFoundRes = await page.goto('/this-route-does-not-exist/');
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('404');
    await page.locator('.back-link').click();
    await expect(page).toHaveURL(/\/$/);

    expect(pageErrors).toEqual([]);
  });
});
