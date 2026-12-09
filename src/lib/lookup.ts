import type { Account, AppData, Category } from './types';
import { ACCOUNT_TYPES, CATEGORY_TYPES } from './types';

export const categoryById = (d: AppData, id: string | null | undefined): Category | undefined =>
  id ? d.categories.find((c) => c.id === id) : undefined;

export const accountById = (d: AppData, id: string | null | undefined): Account | undefined =>
  id ? d.accounts.find((a) => a.id === id) : undefined;

export const categoryName = (d: AppData, id: string | null | undefined) => categoryById(d, id)?.name ?? 'Unkategorisiert';
export const accountName = (d: AppData, id: string | null | undefined) => accountById(d, id)?.name ?? '–';
export const accountTypeLabel = (t: string) => ACCOUNT_TYPES.find((x) => x.value === t)?.label ?? t;
export const categoryTypeLabel = (t: string) => CATEGORY_TYPES.find((x) => x.value === t)?.label ?? t;
