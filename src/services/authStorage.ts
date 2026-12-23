import type { MatchHistoryRecord, TokenId, UserAccount } from '@/game/types';

const ACCOUNTS_KEY = 'vyapaar_royale_accounts_v1';
const ACTIVE_USER_KEY = 'vyapaar_royale_active_user_v1';
const MAX_HISTORY_ITEMS = 50; // Trim oldest details if large; matchesPlayed & matchesWon counters NEVER trim

function simpleHash(input: string): string {
  // Lightweight deterministic hash for local PIN verification (never stores plaintext PIN)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

export function loadAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: UserAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // If quota is tight, prune detailed history first while keeping matchesPlayed/matchesWon intact!
    const trimmed = accounts.map((a) => ({
      ...a,
      history: a.history.slice(0, 12),
    }));
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore if storage disabled
    }
  }
}

export function getActiveUser(): UserAccount | null {
  try {
    const id = localStorage.getItem(ACTIVE_USER_KEY);
    if (!id) return null;
    return loadAccounts().find((a) => a.id === id) ?? null;
  } catch {
    return null;
  }
}

export function setActiveUserId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_USER_KEY, id);
    else localStorage.removeItem(ACTIVE_USER_KEY);
  } catch {
    // ignore
  }
}

export function registerAccount(params: {
  username: string;
  email?: string;
  pin: string;
  avatarColor: string;
  preferredToken: TokenId;
}): { ok: boolean; account?: UserAccount; error?: string } {
  const username = params.username.trim();
  if (username.length < 2) return { ok: false, error: 'Username must be at least 2 characters.' };
  if (username.length > 24) return { ok: false, error: 'Username must be under 24 characters.' };
  if (params.pin.trim().length < 4) return { ok: false, error: 'PIN / passcode must be at least 4 characters.' };

  const accounts = loadAccounts();
  if (accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
    return { ok: false, error: 'That username is already registered. Try signing in!' };
  }

  const account: UserAccount = {
    id: `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    username,
    email: params.email?.trim() || undefined,
    pinHash: simpleHash(`vyapaar:${username.toLowerCase()}:${params.pin.trim()}`),
    avatarColor: params.avatarColor,
    preferredToken: params.preferredToken,
    createdAt: new Date().toISOString(),
    matchesPlayed: 0,
    matchesWon: 0,
    totalEarnings: 0,
    bestNetWorth: 0,
    currentStreak: 0,
    bestStreak: 0,
    history: [],
  };

  saveAccounts([account, ...accounts]);
  setActiveUserId(account.id);
  return { ok: true, account };
}

export function signInAccount(
  username: string,
  pin: string,
): { ok: boolean; account?: UserAccount; error?: string } {
  const cleanName = username.trim().toLowerCase();
  const accounts = loadAccounts();
  const found = accounts.find((a) => a.username.toLowerCase() === cleanName);
  if (!found) return { ok: false, error: 'No account found with that username.' };
  const expected = simpleHash(`vyapaar:${cleanName}:${pin.trim()}`);
  if (found.pinHash !== expected) return { ok: false, error: 'Incorrect PIN / passcode.' };
  setActiveUserId(found.id);
  return { ok: true, account: found };
}

export function updateAccountPreferences(
  userId: string,
  patch: Partial<Pick<UserAccount, 'avatarColor' | 'preferredToken' | 'email'>>,
): UserAccount | null {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return null;
  const updated = { ...accounts[idx], ...patch };
  accounts[idx] = updated;
  saveAccounts(accounts);
  return updated;
}

export function recordMatchResult(userId: string, record: MatchHistoryRecord): UserAccount | null {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return null;

  const acc = accounts[idx];
  // Deduplicate by match ID so re-renders never double-count
  if (acc.history.some((h) => h.id === record.id)) return acc;

  const nextStreak = record.won ? acc.currentStreak + 1 : 0;
  const updated: UserAccount = {
    ...acc,
    matchesPlayed: acc.matchesPlayed + 1,
    matchesWon: acc.matchesWon + (record.won ? 1 : 0),
    totalEarnings: acc.totalEarnings + Math.max(0, record.myNetWorth),
    bestNetWorth: Math.max(acc.bestNetWorth, record.myNetWorth),
    currentStreak: nextStreak,
    bestStreak: Math.max(acc.bestStreak, nextStreak),
    history: [record, ...acc.history].slice(0, MAX_HISTORY_ITEMS),
  };

  accounts[idx] = updated;
  saveAccounts(accounts);
  return updated;
}

export function clearDetailedHistory(userId: string): UserAccount | null {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return null;
  // Intentionally preserves matchesPlayed & matchesWon counters per user request!
  const updated = { ...accounts[idx], history: [] };
  accounts[idx] = updated;
  saveAccounts(accounts);
  return updated;
}
