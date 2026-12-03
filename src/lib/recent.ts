// Customers this browser opened recently, for the home page. Per-viewer convenience
// only: it lives in this browser, can be empty (private window, cleared storage) and
// the page works the same without it. Only the id and the display name are kept.

export type RecentCustomer = { id: string; name: string; at: number };

const KEY = 'c360:recent';
const MAX = 6;

export function readRecent(): RecentCustomer[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw)
      ? raw.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string').slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberRecent(id: string, name: string): void {
  if (!id || !name) return;
  try {
    const rest = readRecent().filter((r) => r.id !== id);
    localStorage.setItem(KEY, JSON.stringify([{ id, name, at: Date.now() }, ...rest].slice(0, MAX)));
  } catch { /* storage unavailable: nothing to remember */ }
}

export function clearRecent(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
