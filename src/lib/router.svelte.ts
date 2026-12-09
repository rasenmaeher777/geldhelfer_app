/** Minimaler Hash-Router (#/pfad/teil) – keine 404 auf GitHub Pages bei Deep Links. */
export const route = $state({ path: '/dashboard', parts: ['dashboard'] as string[], query: new URLSearchParams() });

function parse() {
  const raw = decodeURIComponent(location.hash.replace(/^#/, '')) || '/dashboard';
  const [p, q = ''] = raw.split('?');
  const parts = (p ?? '').split('/').filter(Boolean);
  route.parts = parts.length ? parts : ['dashboard'];
  route.path = '/' + route.parts.join('/');
  route.query = new URLSearchParams(q);
}

export function initRouter(): () => void {
  parse();
  const onChange = () => {
    parse();
    // Fokus auf den Hauptinhalt für Screenreader/Tastatur
    queueMicrotask(() => {
      const main = document.getElementById('main');
      main?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  };
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function navigate(path: string): void {
  location.hash = '#' + path;
}

/** Ohne Verlaufseintrag zur Übersicht zurück (z. B. beim Sperren, damit keine Ansicht stehen bleibt). */
export function resetRoute(): void {
  if (location.hash && location.hash !== '#/') history.replaceState(null, '', location.pathname + location.search);
  parse();
}

export const href = (path: string) => '#' + path;

export function isActive(prefix: string): boolean {
  return route.path === prefix || route.path.startsWith(prefix + '/');
}
