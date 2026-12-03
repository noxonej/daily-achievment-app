import { listAccounts } from './accounts';

/**
 * One-off gifts for a specific linked Google account. The email is stored only as a SHA-256
 * hash. The reducer records each gift id in state.gifts, so a gift is paid out once per account.
 *
 * A gift can also require a name (the account's name or the profile name, any case). That is how
 * the test gift for "Jonce" (2026-12-01) reaches only Jonas's own test character: it needs BOTH
 * the owner's Google account AND the name Jonce. Nobody else's data, the starting balance or other
 * accounts are touched. Without a linked Google account nothing is given.
 */
interface Gift {
  id: string;
  emailSha256: string;
  amount: number;
  chests?: number;
  /** Only for an account or character with this name (case-insensitive). */
  name?: string;
}

const OWNER = '20a234f767828302d6e075e500701bc142284e68a46ae66206d8600cd849f142';

export const GIFTS: Gift[] = [
  { id: 'owner-2026-11-16', emailSha256: OWNER, amount: 10000 },
  // Testing only (Jonas asked, 2026-12-01): 5,000 coins + 3 chests for the character Jonce.
  { id: 'test-jonce-2026-12', emailSha256: OWNER, amount: 5000, chests: 3, name: 'jonce' },
  // Jonas asked again (2026-12-02): another 10,000 coins for Jonce, once. Same two checks.
  { id: 'test-jonce-2026-12-10k', emailSha256: OWNER, amount: 10000, name: 'jonce' },
  // Jonas asked (2026-12-03, master plan task 6): 50,000 coins for Jonce, once. Same two checks.
  { id: 'test-jonce-2026-12-50k', emailSha256: OWNER, amount: 50000, name: 'jonce' },
];

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The gifts this account qualifies for (pure, so it is unit-tested). */
export function giftsMatching(emailSha256: string, names: Array<string | undefined>): Gift[] {
  const have = new Set(names.map((n) => (n ?? '').trim().toLowerCase()).filter(Boolean));
  return GIFTS.filter((g) => g.emailSha256 === emailSha256 && (!g.name || have.has(g.name)));
}

export async function giftsFor(storageKey: string, profileName?: string): Promise<Array<{ id: string; amount: number; chests?: number }>> {
  try {
    const acc = listAccounts().find((a) => a.storageKey === storageKey);
    const email = acc?.google?.email;
    if (!email || !crypto?.subtle) return [];
    const h = await sha256(email.trim().toLowerCase());
    return giftsMatching(h, [acc?.name, profileName]).map((g) => ({ id: g.id, amount: g.amount, chests: g.chests }));
  } catch {
    return [];
  }
}
