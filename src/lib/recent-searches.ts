// Lightweight recent-search history, stored in localStorage.
// Survives sign-in/out; future enhancement can sync to a Supabase table.

export type RecentDrug = {
  id: string;
  name: string;
  strength?: string | null;
  generic_name?: string | null;
  zip?: string | null;
  viewed_at: number;
};

const KEY = "pt:recent-drugs";
const MAX = 8;

function safeRead(): RecentDrug[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.id && r.name) : [];
  } catch {
    return [];
  }
}

export function getRecentDrugs(): RecentDrug[] {
  return safeRead();
}

export function pushRecentDrug(entry: Omit<RecentDrug, "viewed_at">) {
  if (typeof window === "undefined") return;
  const list = safeRead().filter((r) => r.id !== entry.id);
  list.unshift({ ...entry, viewed_at: Date.now() });
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    window.dispatchEvent(new Event("pt:recent-drugs-changed"));
  } catch {
    // ignore quota errors
  }
}

export function clearRecentDrugs() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("pt:recent-drugs-changed"));
}
