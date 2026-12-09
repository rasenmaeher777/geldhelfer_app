import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';

/** Alle Ansichten der App (Hash-Routen). */
export const ROUTES = [
  '/dashboard', '/review', '/review?view=year', '/transactions', '/import', '/fixed', '/budget', '/forecast', '/goals', '/living', '/plan', '/more',
  '/wealth/accounts', '/wealth/depot', '/wealth/allocation', '/wealth/history',
  '/simulations/plan', '/simulations/withdrawal', '/simulations/emergency', '/simulations/interest', '/simulations/tax',
  '/knowledge', '/knowledge/glossar', '/knowledge/notgroschen', '/knowledge/grundprinzipien', '/knowledge/anlageformen', '/knowledge/steuern',
  '/settings', '/settings/categories', '/settings/rules', '/settings/profiles',
] as const;

/** Öffnet die App im Demo-Modus mit Beispieldaten (oder leerem Tresor) und wartet, bis die Seite fertig ist. */
export async function openApp(page: Page, route: string, seed: 'demo' | 'empty' = 'demo') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(`./?demo&seed${seed === 'empty' ? '=empty' : ''}#${route}`);
  await waitReady(page);
  return errors;
}

export async function waitReady(page: Page) {
  await expect(page.locator('main h1, .auth h1, h1').first()).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  // Diagramme: Canvas muss gezeichnet sein; Animationen abwarten
  await page.waitForFunction(() => [...document.querySelectorAll('canvas')].every((c) => c.width > 0 && c.height > 0));
  await page.waitForTimeout(350);
}

export interface LayoutIssue { kind: string; el: string; detail: string }

/**
 * Prüft die sichtbare Seite auf typische Layoutfehler:
 * - Elemente, die aus dem Bildschirm ragen (horizontal)
 * - abgeschnittener Text (Überlauf ohne „…“), ungewollt gekürzte Texte
 * - sich überlappende Bedienelemente/Texte
 * - zu kleine Tippflächen und zu kleine Schrift auf Touch-Geräten
 * - Diagramme, die breiter als ihr Container sind
 */
export async function auditLayout(page: Page, opts: { touch?: boolean; root?: string } = {}): Promise<LayoutIssue[]> {
  return page.evaluate(({ touch, root }) => {
    const issues: { kind: string; el: string; detail: string }[] = [];
    const vw = document.documentElement.clientWidth;
    const scope: Element = (root && document.querySelector(root)) || document.body;
    const describe = (el: Element) => {
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).filter((c) => !c.startsWith('svelte-')).join('.') : '';
      const txt = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 50);
      const aria = el.getAttribute('aria-label');
      return `<${el.tagName.toLowerCase()}${cls}>${aria ? ` [${aria}]` : ''}${txt ? ` „${txt}“` : ''}`;
    };
    const visible = (el: Element) => {
      if (el.closest('.sr-only, .skip, dialog:not([open]), [hidden], details:not([open]) > :not(summary)')) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    /** Liegt das Element in einem Container, der selbst scrollt oder bewusst abschneidet? */
    const clippedBy = (el: Element): Element | null => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return p;
      }
      return null;
    };
    /** Tatsächlich sichtbarer Ausschnitt: Rechteck geschnitten mit allen abschneidenden Vorfahren (Scrollbereiche). */
    const visibleRect = (el: Element) => {
      const r = el.getBoundingClientRect();
      let { left, top, right, bottom } = r;
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
          const pr = p.getBoundingClientRect();
          if (cs.overflowX !== 'visible') { left = Math.max(left, pr.left); right = Math.min(right, pr.right); }
          if (cs.overflowY !== 'visible') { top = Math.max(top, pr.top); bottom = Math.min(bottom, pr.bottom); }
        }
        if (cs.position === 'fixed') break;
      }
      return { left, top, right, bottom };
    };
    const fixedAncestor = (el: Element): Element | null => {
      for (let p: Element | null = el; p; p = p.parentElement) {
        const pos = getComputedStyle(p).position;
        if (pos === 'fixed' || pos === 'sticky') return p;
        if (p.tagName === 'DIALOG') return p;
      }
      return null;
    };

    const all = [...scope.querySelectorAll('*')].filter((el) => !(el instanceof SVGElement && el.tagName !== 'svg') && visible(el));

    // 1. Horizontaler Überlauf aus dem Bildschirm
    if (document.documentElement.scrollWidth > vw + 1) issues.push({ kind: 'page-overflow', el: 'document', detail: `scrollWidth ${document.documentElement.scrollWidth} > ${vw}` });
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.right <= vw + 1 && r.left >= -1) continue;
      const c = clippedBy(el);
      if (c) {
        const cr = c.getBoundingClientRect();
        if (cr.right <= vw + 1 && cr.left >= -1) continue; // Scroll-Container selbst passt → ok
      }
      issues.push({ kind: 'offscreen', el: describe(el), detail: `left ${Math.round(r.left)}, right ${Math.round(r.right)}, viewport ${vw}` });
    }

    // 2. Abgeschnittener Text
    for (const el of all) {
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if (/(hidden|clip)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) {
        if (cs.textOverflow === 'ellipsis') {
          if (!el.getAttribute('title') && !el.closest('[title]')) issues.push({ kind: 'ellipsis-no-title', el: describe(el), detail: 'gekürzter Text ohne title/Tooltip' });
        } else issues.push({ kind: 'text-clipped', el: describe(el), detail: `scrollWidth ${el.scrollWidth} > ${el.clientWidth}` });
      }
      if (/(hidden|clip)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2 && !cs.getPropertyValue('-webkit-line-clamp').match(/\d/)) {
        issues.push({ kind: 'text-clipped-y', el: describe(el), detail: `scrollHeight ${el.scrollHeight} > ${el.clientHeight}` });
      }
    }

    // 3. Überlappungen zwischen Bedienelementen und Texten
    const targets = all.filter((el) => el.matches('button, a[href], input:not([type=hidden]), select, textarea, h1, h2, h3, .kpi, .chip, summary, label.check'));
    for (let i = 0; i < targets.length; i++) {
      for (let j = i + 1; j < targets.length; j++) {
        const a = targets[i]!, b = targets[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        if (fixedAncestor(a) !== fixedAncestor(b)) continue;
        const ra = visibleRect(a), rb = visibleRect(b);
        const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (w <= 2 || h <= 2) continue;
        // bewusste Überlagerung: absolut positioniertes Element im selben Eingabe-Wrapper (z. B. Auge-Symbol im Passwortfeld)
        const abs = (x: Element) => getComputedStyle(x).position === 'absolute';
        if ((abs(a) && a.parentElement?.contains(b)) || (abs(b) && b.parentElement?.contains(a))) continue;
        issues.push({ kind: 'overlap', el: `${describe(a)} ⟷ ${describe(b)}`, detail: `${Math.round(w)}×${Math.round(h)} px` });
      }
    }

    // 4. Touch: Tippflächen ≥ 24 px (WCAG 2.5.8), Schrift ≥ 11 px
    if (touch) {
      for (const el of targets.filter((e) => e.matches('button, a[href], select, input[type=checkbox], input[type=radio], summary'))) {
        const cs = getComputedStyle(el);
        if (el.matches('a') && cs.display === 'inline' && el.parentElement?.closest('p, li, small, .notice, td, .disclaimer, span')) continue; // Fließtext-Link
        const target = el.matches('input[type=checkbox], input[type=radio]') ? (el.closest('label') ?? el) : el;
        const r = target.getBoundingClientRect();
        if (r.width < 24 || r.height < 24) issues.push({ kind: 'tap-target', el: describe(el), detail: `${Math.round(r.width)}×${Math.round(r.height)} px` });
      }
      for (const el of all) {
        const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (hasText && parseFloat(getComputedStyle(el).fontSize) < 11) issues.push({ kind: 'tiny-font', el: describe(el), detail: getComputedStyle(el).fontSize });
      }
    }

    // 5. Diagramme passen in ihren Container
    for (const c of document.querySelectorAll('canvas')) {
      const p = c.parentElement!.getBoundingClientRect();
      const r = c.getBoundingClientRect();
      if (r.width > p.width + 1) issues.push({ kind: 'chart-overflow', el: describe(c.parentElement!), detail: `${Math.round(r.width)} > ${Math.round(p.width)}` });
    }
    // Doppelte Meldungen (Eltern + Kinder) reduzieren
    const seen = new Set<string>();
    return issues.filter((x) => { const k = x.kind + x.el; if (seen.has(k)) return false; seen.add(k); return true; });
  }, { touch: !!opts.touch, root: opts.root ?? '' });
}

export function formatIssues(issues: LayoutIssue[]) {
  return issues.map((i) => `  [${i.kind}] ${i.el} – ${i.detail}`).join('\n');
}

/** Barrierefreiheit (WCAG 2.1 AA) inkl. Farbkontrast. */
export async function auditA11y(page: Page, include?: string) {
  let b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  if (include) b = b.include(include);
  const res = await b.analyze();
  return res.violations.map((v) => `  [${v.id}] ${v.help} (${v.impact}) – ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}${v.nodes.length > 4 ? ` … +${v.nodes.length - 4}` : ''}`);
}

export async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: `e2e/.shots/${info.project.name}/${name.replace(/^\//, '').replace(/\//g, '_') || 'root'}.png`, fullPage: true });
}
