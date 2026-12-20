import { expect, type Page } from '@playwright/test';

export function trackRuntimeErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return {
    assertClean: () => {
      expect(consoleErrors, 'Expected no console errors').toEqual([]);
      expect(pageErrors, 'Expected no uncaught page errors').toEqual([]);
    },
  };
}
