/**
 * Verhalten bei Änderung der Fenstergröße, Dialoge, Navigation, Dunkelmodus
 * und die Verdrahtung der Rechner in der Oberfläche (Eingabe → angezeigtes Ergebnis).
 */
import { expect, test, type Page } from '@playwright/test';
import { auditA11y, auditLayout, formatIssues, openApp, shot, waitReady } from './utils';

// Diese Tests steuern die Fenstergröße selbst → nur einmal (Laptop-Projekt) ausführen
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'nur im Laptop-Projekt'); });

const WIDTHS = [320, 360, 375, 414, 600, 767, 768, 900, 1024, 1099, 1100, 1280, 1440, 1920];

async function columns(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length);
}

test('Fenster von 320 bis 1920 px: kein Überlauf, Navigation und Raster wechseln an den Umbruchpunkten', async ({ page }) => {
  await openApp(page, '/dashboard');
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(250); // Diagramme reagieren auf ResizeObserver
    const mobile = w < 768;
    await expect(page.locator('nav.tabbar'), `Tab-Leiste bei ${w}px`).toBeVisible({ visible: mobile });
    await expect(page.locator('aside.sidebar'), `Seitenleiste bei ${w}px`).toBeVisible({ visible: !mobile });
    await expect(page.locator('header.topbar'), `Kopfzeile bei ${w}px`).toBeVisible({ visible: mobile });
    expect(await columns(page, '.grid.cols-3'), `Spalten bei ${w}px`).toBe(w < 768 ? 1 : w < 1100 ? 2 : 3);
    const issues = await auditLayout(page, { touch: mobile });
    expect(issues, `bei ${w}px:\n${formatIssues(issues)}`).toEqual([]);
  }
});

test('Diagramme passen sich beim Verkleinern und Vergrößern an', async ({ page }) => {
  await openApp(page, '/budget');
  for (const w of [1440, 390, 1024, 320, 1280]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const sizes = await page.locator('.chart').evaluateAll((els) => els.map((el) => {
      const c = el.querySelector('canvas')!.getBoundingClientRect();
      const p = el.getBoundingClientRect();
      return { c: Math.round(c.width), p: Math.round(p.width) };
    }));
    expect(sizes.length).toBeGreaterThan(0);
    for (const s of sizes) expect(Math.abs(s.c - s.p), `Canvas ${s.c}px vs. Container ${s.p}px bei ${w}px`).toBeLessThanOrEqual(1);
  }
});

test('Tabellen bleiben scrollbar statt die Seite zu sprengen', async ({ page }) => {
  for (const route of ['/fixed', '/living', '/simulations/plan', '/wealth/depot', '/forecast']) {
    await openApp(page, route);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.waitForTimeout(250);
    const issues = await auditLayout(page, { touch: true });
    expect(issues, `${route} bei 320px:\n${formatIssues(issues)}`).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 800 });
  }
});

test('Letzter Inhalt wird auf dem iPhone nicht von der Tab-Leiste verdeckt', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  for (const route of ['/dashboard', '/settings', '/transactions', '/knowledge/steuern']) {
    await openApp(page, route);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(150);
    const { lastBottom, barTop } = await page.evaluate(() => {
      const main = document.getElementById('main')!;
      const kids = [...main.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().height > 0 && !e.closest('details:not([open]) > :not(summary), .sr-only, dialog:not([open])'));
      const lastBottom = Math.max(...kids.map((e) => e.getBoundingClientRect().bottom));
      return { lastBottom, barTop: document.querySelector('nav.tabbar')!.getBoundingClientRect().top };
    });
    expect(lastBottom, `${route}: letzter Inhalt endet bei ${lastBottom}px, Tab-Leiste beginnt bei ${barTop}px`).toBeLessThanOrEqual(barTop);
  }
});

test('Dialoge passen auf iPhone (Bottom Sheet) und Desktop', async ({ page }, info) => {
  test.setTimeout(240_000);
  const dialogs: { route: string; open: (p: Page) => Promise<void>; name: string }[] = [
    { route: '/transactions', name: 'Buchung', open: (p) => p.getByRole('button', { name: 'Buchung', exact: true }).click() },
    { route: '/fixed', name: 'Vertrag', open: (p) => p.locator('tr.clickable').first().click() },
    { route: '/goals', name: 'Ziel', open: (p) => p.getByRole('button', { name: 'Sparziel', exact: true }).click() },
    { route: '/wealth/accounts', name: 'Konto', open: (p) => p.getByRole('button', { name: 'Konto', exact: true }).click() },
    { route: '/wealth/depot', name: 'Position', open: (p) => p.getByRole('button', { name: 'Position', exact: true }).click() },
  ];
  for (const w of [320, 390, 1280]) {
    await page.setViewportSize({ width: w, height: w < 768 ? 700 : 800 });
    for (const d of dialogs) {
      await openApp(page, d.route);
      await d.open(page);
      const dlg = page.locator('dialog[open]');
      await expect(dlg, `${d.name}-Dialog öffnet bei ${w}px`).toBeVisible();
      await page.waitForTimeout(250);
      const box = (await dlg.boundingBox())!;
      expect(box.x, 'links im Bild').toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, 'rechts im Bild').toBeLessThanOrEqual(w + 1);
      expect(box.y, 'oben im Bild').toBeGreaterThanOrEqual(-1);
      expect(box.y + box.height, 'unten im Bild').toBeLessThanOrEqual((w < 768 ? 700 : 800) + 1);
      if (w < 768) expect(Math.round(box.y + box.height), 'Bottom Sheet sitzt unten').toBeGreaterThanOrEqual((700) - 2);
      const issues = await auditLayout(page, { touch: w < 768, root: 'dialog[open]' });
      expect(issues, `${d.name}-Dialog bei ${w}px:\n${formatIssues(issues)}`).toEqual([]);
      const a11y = await auditA11y(page, 'dialog[open]');
      expect(a11y, `${d.name}-Dialog:\n${a11y.join('\n')}`).toEqual([]);
      await shot(page, info, `dialog_${d.name}_${w}`);
      await page.keyboard.press('Escape');
      await expect(dlg).toHaveCount(0);
    }
  }
});

test('Aufklappbare Bereiche (Checkliste, Annahmen) sind geöffnet fehlerfrei', async ({ page }) => {
  for (const w of [320, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const route of ['/dashboard', '/simulations/plan']) {
      await openApp(page, route);
      for (const s of await page.locator('details > summary').all()) await s.click();
      await page.waitForTimeout(200);
      const issues = await auditLayout(page, { touch: w < 768 });
      expect(issues, `${route} bei ${w}px (aufgeklappt):\n${formatIssues(issues)}`).toEqual([]);
      const a11y = await auditA11y(page);
      expect(a11y, `${route} (aufgeklappt):\n${a11y.join('\n')}`).toEqual([]);
    }
  }
});

test('Suchfelder: Lupen-Symbol überdeckt den Text nicht', async ({ page }) => {
  for (const route of ['/transactions', '/knowledge']) {
    await openApp(page, route);
    const r = await page.locator('label.search').first().evaluate((l) => {
      const svg = l.querySelector('svg')!.getBoundingClientRect();
      const input = l.querySelector('input')!;
      const ir = input.getBoundingClientRect();
      return { iconRight: svg.right, textLeft: ir.left + parseFloat(getComputedStyle(input).paddingLeft) };
    });
    expect(r.textLeft, `${route}: Text beginnt bei ${r.textLeft}px, Symbol endet bei ${r.iconRight}px`).toBeGreaterThan(r.iconRight);
  }
});

test('Dunkelmodus per Einstellung: Kontraste und Layout', async ({ page }) => {
  await openApp(page, '/settings');
  await page.getByRole('button', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const route of ['/dashboard', '/budget', '/transactions', '/wealth/accounts', '/simulations/tax']) {
    await page.evaluate((r) => { location.hash = '#' + r; }, route);
    await waitReady(page);
    const a11y = await auditA11y(page);
    expect(a11y, `Dunkel ${route}:\n${a11y.join('\n')}`).toEqual([]);
  }
});

test('Tastaturbedienung: Fokus ist sichtbar und landet nach Navigation im Inhalt', async ({ page }) => {
  await openApp(page, '/dashboard');
  await page.keyboard.press('Tab');
  const skip = page.locator('a.skip');
  await expect(skip).toBeFocused();
  const box = await skip.boundingBox();
  expect(box && box.x >= 0, 'Sprunglink wird bei Fokus sichtbar').toBe(true);
  await page.locator('aside.sidebar a', { hasText: 'Budget' }).click();
  await waitReady(page);
  await expect(page.locator('#main')).toBeFocused();
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');
});

test.describe('Rechner in der Oberfläche', () => {
  async function fill(page: Page, label: string | RegExp, value: string) {
    // Name eines Eingabefelds enthält auch seinen aktuellen Wert → nicht exakt suchen
    const f = page.getByLabel(label);
    await f.fill(value);
    await f.dispatchEvent('input');
  }
  const cell = (page: Page, row: string) => page.locator('tr', { hasText: row }).locator('td.r');

  test('Vorabpauschale: Referenzbeispiel 10.000 € → 11.000 €, Basiszins 3,2 %', async ({ page }) => {
    await openApp(page, '/simulations/tax');
    await fill(page, 'Wert zum Jahresanfang', '10.000,00');
    await fill(page, 'Wert zum Jahresende (geschätzt)', '11.000,00');
    await fill(page, 'Ausschüttungen im Jahr', '0');
    await page.getByLabel('Fondsart').selectOption('aktienfonds');
    await fill(page, 'Basiszins (aus config.json)', '3,2');
    await fill(page, 'Noch freier Sparerpauschbetrag', '0');
    await page.getByLabel('Kirchensteuer').selectOption({ label: 'keine' });
    await expect(cell(page, 'Basisertrag')).toHaveText(/224,00\s€/);
    await expect(cell(page, 'Steuerpflichtig')).toHaveText(/156,80\s€/);
    await expect(cell(page, 'Geschätzte Steuer')).toHaveText(/41,36\s€/);
    await page.getByLabel('Kirchensteuer').selectOption({ label: '9 %' });
    await expect(cell(page, 'Geschätzte Steuer')).toHaveText(/43,90\s€/);
  });

  test('Sparplan ohne Zins: Endwert = Einzahlungen', async ({ page }) => {
    await openApp(page, '/simulations/plan');
    await fill(page, 'Startkapital', '1.000');
    await fill(page, 'Monatliche Sparrate', '100');
    await page.getByText('Annahmen bearbeiten').click();
    for (const l of ['Vorsichtig p. a.', 'Mittel p. a.', 'Optimistisch p. a.', 'Inflation p. a.']) await fill(page, l, '0');
    await page.getByLabel(/Laufzeit/).fill('10');
    const row = page.locator('tbody tr').first().locator('td');
    await expect(row.nth(1)).toHaveText(/13\.000\s€/); // 1.000 + 100 × 120
    await expect(row.nth(3)).toHaveText(/13\.000\s€/);
    await expect(row.nth(4)).toHaveText(/^0\s€$/);
  });

  test('Ungültige Beträge werden markiert statt falsch gerechnet', async ({ page }) => {
    await openApp(page, '/simulations/tax');
    const f = page.getByLabel('Wert zum Jahresanfang');
    await f.fill('1.23');
    await f.dispatchEvent('input');
    await expect(f).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Bitte einen gültigen Betrag eingeben')).toBeVisible();
  });
});
