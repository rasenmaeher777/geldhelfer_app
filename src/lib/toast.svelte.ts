export const toasts = $state({ items: [] as { id: number; text: string; kind: 'info' | 'error' }[] });
let n = 0;

export function toast(text: string, kind: 'info' | 'error' = 'info', ms = 3500): void {
  const id = ++n;
  toasts.items.push({ id, text, kind });
  setTimeout(() => dismissToast(id), ms);
}

export function dismissToast(id: number): void {
  toasts.items = toasts.items.filter((t) => t.id !== id);
}
