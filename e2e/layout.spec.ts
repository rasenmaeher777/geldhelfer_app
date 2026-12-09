/**
 * Jede Ansicht in jeder Gerätegröße (siehe playwright.config.ts → projects):
 * keine Layoutfehler, keine Barrierefreiheitsverstöße, keine JavaScript-Fehler.
 */
import { expect, test } from '@playwright/test';
import { auditA11y, auditLayout, formatIssues, openApp, ROUTES, shot } from './utils';

for (const route of ROUTES) {
  test(`Layout ${route}`, async ({ page }, info) => {
    const errors = await openApp(page, route);
    const touch = !!info.project.use.hasTouch;

    await expect(page.locator('h1'), 'genau eine Hauptüberschrift').toHaveCount(1);

    const mobile = (info.project.use.viewport?.width ?? 1280) < 768;
    await expect(page.locator('nav.tabbar')).toBeVisible({ visible: mobile });
    await expect(page.locator('aside.sidebar')).toBeVisible({ visible: !mobile });

    const issues = await auditLayout(page, { touch });
    expect(issues, `Layoutprobleme auf ${route}:\n${formatIssues(issues)}`).toEqual([]);

    const a11y = await auditA11y(page);
    expect(a11y, `Barrierefreiheit auf ${route}:\n${a11y.join('\n')}`).toEqual([]);

    expect(errors, 'keine JavaScript-Fehler').toEqual([]);
    await shot(page, info, route);
  });
}

test('Leerer Tresor: Willkommensseiten ohne Layoutfehler', async ({ page }, info) => {
  test.setTimeout(180_000);
  for (const route of ['/dashboard', '/transactions', '/budget', '/forecast', '/wealth/depot', '/wealth/allocation', '/wealth/history', '/import', '/fixed', '/goals', '/living']) {
    const errors = await openApp(page, route, 'empty');
    const issues = await auditLayout(page, { touch: !!info.project.use.hasTouch });
    expect(issues, `Layoutprobleme (leer) auf ${route}:\n${formatIssues(issues)}`).toEqual([]);
    const a11y = await auditA11y(page);
    expect(a11y, `Barrierefreiheit (leer) auf ${route}:\n${a11y.join('\n')}`).toEqual([]);
    expect(errors).toEqual([]);
    await shot(page, info, `leer${route}`);
  }
});

test('Tresor einrichten und entsperren: Formulare passen auf jede Breite', async ({ page }, info) => {
  await page.goto('./?demo#/dashboard');
  await expect(page.getByRole('heading', { level: 1, name: 'Tresor einrichten' })).toBeVisible();
  let issues = await auditLayout(page, { touch: !!info.project.use.hasTouch });
  expect(issues, formatIssues(issues)).toEqual([]);
  expect(await auditA11y(page)).toEqual([]);
  await shot(page, info, 'auth_setup');

  const pass = 'korrekt pferd batterie heftklammer';
  await page.getByLabel('Neue Tresor-Passphrase').fill(pass);
  await page.getByLabel('Passphrase bestätigen').fill(pass);
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Wiederherstellungsschlüssel' })).toBeVisible({ timeout: 20_000 });
  issues = await auditLayout(page, { touch: !!info.project.use.hasTouch });
  expect(issues, formatIssues(issues)).toEqual([]);
  expect(await auditA11y(page)).toEqual([]);
  await shot(page, info, 'auth_recovery');

  await page.getByLabel('Ich habe den Wiederherstellungsschlüssel sicher notiert.').check();
  await page.getByRole('button', { name: 'Tresor anlegen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible({ timeout: 20_000 });

  // Sperren → Entsperren-Bildschirm
  await page.getByRole('button', { name: 'Sperren' }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  issues = await auditLayout(page, { touch: !!info.project.use.hasTouch });
  expect(issues, formatIssues(issues)).toEqual([]);
  expect(await auditA11y(page)).toEqual([]);
  await shot(page, info, 'auth_unlock');
});
