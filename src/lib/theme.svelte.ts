export type ThemeChoice = 'system' | 'light' | 'dark';
const KEY = 'geldhelfer-theme'; // keine Finanzinformation – darf unverschlüsselt liegen

export const theme = $state({ choice: 'system' as ThemeChoice, dark: false });

function apply() {
  const root = document.documentElement;
  if (theme.choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme.choice);
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  theme.dark = theme.choice === 'dark' || (theme.choice === 'system' && mq.matches);
  const color = theme.dark ? '#0E0E0E' : '#F7F7F5';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    if (theme.choice === 'system') {
      m.setAttribute('content', m.getAttribute('media')?.includes('dark') ? '#0E0E0E' : '#F7F7F5');
    } else m.setAttribute('content', color);
  });
}

export function initTheme() {
  const stored = localStorage.getItem(KEY);
  theme.choice = stored === 'light' || stored === 'dark' ? stored : 'system';
  apply();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
}

export function setTheme(choice: ThemeChoice) {
  theme.choice = choice;
  if (choice === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice);
  apply();
}

/** Liest eine CSS-Variable (für Chart-Farben). */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
