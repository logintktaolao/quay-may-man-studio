import type { Participant, SecretSantaPair, TeamResult } from '../types';

/** Cryptographically strong float in [0, 1). */
export function cryptoRandomFloat(): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] / 4294967296;
}

/** Cryptographically strong integer in [0, max). */
export function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  return Math.floor(cryptoRandomFloat() * max);
}

/** Fisher-Yates shuffle using crypto RNG. */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** Pick 1 item proportional to positive weight. */
export function pickWeightedOne<T extends { weight?: number }>(items: readonly T[]): T | null {
  if (items.length === 0) return null;
  let total = 0;
  for (const item of items) {
    total += Math.max(0.01, Number(item.weight) || 1);
  }
  let target = cryptoRandomFloat() * total;
  for (const item of items) {
    const w = Math.max(0.01, Number(item.weight) || 1);
    target -= w;
    if (target <= 0) return item;
  }
  return items[items.length - 1];
}

/** Weighted sampling without replacement up to count items. */
export function pickWeightedBatch<T extends { weight?: number }>(
  items: readonly T[],
  count: number
): T[] {
  const pool = [...items];
  const target = Math.min(Math.max(0, count), pool.length);
  const picked: T[] = [];
  for (let i = 0; i < target; i++) {
    const chosen = pickWeightedOne(pool);
    if (!chosen) break;
    picked.push(chosen);
    const idx = pool.indexOf(chosen);
    if (idx >= 0) pool.splice(idx, 1);
  }
  return picked;
}

/** Split participants into N teams, optionally balanced across departments. */
export function splitIntoTeams(
  participants: readonly Participant[],
  teamCount: number,
  balanceByDept: boolean,
  existingNames?: string[]
): TeamResult[] {
  const count = Math.max(2, Math.min(teamCount, Math.max(2, participants.length)));
  const teams: TeamResult[] = Array.from({ length: count }, (_, idx) => ({
    id: `team-${idx + 1}`,
    name: existingNames?.[idx]?.trim() || `Đội ${idx + 1}`,
    members: [],
  }));

  if (!balanceByDept) {
    const shuffled = cryptoShuffle(participants);
    shuffled.forEach((p, i) => {
      teams[i % count].members.push(p);
    });
    return teams;
  }

  // Group by department, shuffle within each department, then round-robin assign
  const byDept = new Map<string, Participant[]>();
  for (const p of participants) {
    const key = (p.department || 'Chung').trim().toLowerCase();
    const list = byDept.get(key) ?? [];
    list.push(p);
    byDept.set(key, list);
  }

  const orderedDepts = cryptoShuffle(Array.from(byDept.values()));
  let cursor = cryptoRandomInt(count);
  for (const group of orderedDepts) {
    const shuffledGroup = cryptoShuffle(group);
    for (const member of shuffledGroup) {
      teams[cursor % count].members.push(member);
      cursor++;
    }
  }
  return teams;
}

/**
 * Generates a strict derangement (nobody gets themselves) for Secret Santa.
 * When avoidSameDept is true, attempts up to 250 random draws preferring cross-department pairs.
 */
export function generateSecretSanta(
  participants: readonly Participant[],
  avoidSameDept: boolean
): { pairs: SecretSantaPair[]; avoidedSameDept: boolean } {
  const n = participants.length;
  if (n < 2) return { pairs: [], avoidedSameDept: true };

  const makeDerangement = (checkDept: boolean): Participant[] | null => {
    const attempts = checkDept ? 250 : 500;
    for (let a = 0; a < attempts; a++) {
      const receivers = cryptoShuffle(participants);
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (participants[i].id === receivers[i].id) {
          ok = false;
          break;
        }
        if (
          checkDept &&
          participants[i].department &&
          receivers[i].department &&
          participants[i].department.trim().toLowerCase() ===
            receivers[i].department.trim().toLowerCase()
        ) {
          ok = false;
          break;
        }
      }
      if (ok) return receivers;
    }
    return null;
  };

  let avoided = true;
  let receivers = avoidSameDept ? makeDerangement(true) : null;
  if (!receivers) {
    avoided = !avoidSameDept;
    receivers = makeDerangement(false);
  }

  // Deterministic guaranteed derangement fallback (single cyclic shift) if rejection sampling misses
  if (!receivers) {
    const shifted = cryptoShuffle(participants);
    const rot = [...shifted.slice(1), shifted[0]];
    const map = new Map<string, Participant>();
    shifted.forEach((p, idx) => map.set(p.id, rot[idx]));
    receivers = participants.map((p) => map.get(p.id)!);
  }

  return {
    pairs: participants.map((giver, idx) => ({
      giver,
      receiver: receivers![idx],
      viewed: false,
    })),
    avoidedSameDept: avoided,
  };
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${cryptoRandomInt(999999).toString(36)}`;
}
