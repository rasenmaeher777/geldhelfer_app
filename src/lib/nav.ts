export interface NavItem { path: string; label: string; icon: string }
export interface NavGroup { title: string; hint: string; items: NavItem[] }

/** Seitenleiste: nach den Fragen geordnet, die sich Nutzer stellen. */
export const NAV_GROUPS: NavGroup[] = [
  { title: 'Überblick', hint: 'Wie steht’s?', items: [
    { path: '/dashboard', label: 'Start', icon: 'home' },
  ] },
  { title: 'Rückblick', hint: 'Was ist passiert?', items: [
    { path: '/review', label: 'Monatsrückblick', icon: 'dashboard' },
    { path: '/transactions', label: 'Buchungen', icon: 'list' },
    { path: '/import', label: 'Kontoauszug importieren', icon: 'upload' },
  ] },
  { title: 'Planen', hint: 'Was kommt?', items: [
    { path: '/budget', label: 'Budget', icon: 'budget' },
    { path: '/fixed', label: 'Fixkosten', icon: 'repeat' },
    { path: '/goals', label: 'Sparziele', icon: 'target' },
    { path: '/forecast', label: 'Prognose', icon: 'trending' },
    { path: '/simulations', label: 'Rechner', icon: 'calculator' },
  ] },
  { title: 'Vermögen', hint: 'Was habe ich?', items: [
    { path: '/wealth', label: 'Konten & Depot', icon: 'bank' },
  ] },
  { title: 'Lernen', hint: 'Wie funktioniert’s?', items: [
    { path: '/knowledge', label: 'Wissen', icon: 'book' },
  ] },
];

/** Flache Liste (z. B. für Tests) */
export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), { path: '/settings', label: 'Einstellungen', icon: 'settings' }];

export const REVIEW_PATHS = ['/review', '/transactions', '/import'];
export const PLAN_PATHS = ['/plan', '/fixed', '/budget', '/forecast', '/goals', '/simulations', '/living'];
export const MORE_PATHS = ['/more', '/settings'];

export const TABS: (NavItem & { match: string[] })[] = [
  { path: '/dashboard', label: 'Start', icon: 'home', match: ['/dashboard'] },
  { path: '/review', label: 'Rückblick', icon: 'dashboard', match: REVIEW_PATHS },
  { path: '/plan', label: 'Planen', icon: 'plan', match: PLAN_PATHS },
  { path: '/wealth', label: 'Vermögen', icon: 'bank', match: ['/wealth'] },
  { path: '/knowledge', label: 'Wissen', icon: 'book', match: ['/knowledge'] },
];
