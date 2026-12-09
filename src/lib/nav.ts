export interface NavItem { path: string; label: string; icon: string }

export const NAV: NavItem[] = [
  { path: '/dashboard', label: 'Übersicht', icon: 'dashboard' },
  { path: '/transactions', label: 'Buchungen', icon: 'list' },
  { path: '/import', label: 'Import', icon: 'upload' },
  { path: '/fixed', label: 'Fixkosten', icon: 'repeat' },
  { path: '/budget', label: 'Budget', icon: 'budget' },
  { path: '/forecast', label: 'Prognose', icon: 'trending' },
  { path: '/goals', label: 'Sparziele', icon: 'target' },
  { path: '/wealth', label: 'Vermögen', icon: 'bank' },
  { path: '/simulations', label: 'Simulationen', icon: 'calculator' },
  { path: '/knowledge', label: 'Wissen', icon: 'book' },
  { path: '/settings', label: 'Einstellungen', icon: 'settings' },
];

export const PLAN_PATHS = ['/plan', '/fixed', '/budget', '/forecast', '/goals', '/simulations'];
export const MORE_PATHS = ['/more', '/import', '/knowledge', '/settings', '/living'];

export const TABS: (NavItem & { match: string[] })[] = [
  { path: '/dashboard', label: 'Übersicht', icon: 'dashboard', match: ['/dashboard'] },
  { path: '/transactions', label: 'Buchungen', icon: 'list', match: ['/transactions'] },
  { path: '/plan', label: 'Planen', icon: 'plan', match: PLAN_PATHS },
  { path: '/wealth', label: 'Vermögen', icon: 'bank', match: ['/wealth'] },
  { path: '/more', label: 'Mehr', icon: 'more', match: MORE_PATHS },
];
