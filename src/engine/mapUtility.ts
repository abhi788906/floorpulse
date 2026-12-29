import type { ColleaguePin } from '../data/officeFloorplan';
import type { PresenceStatus } from '../services/amplifyClient';

export const AVAILABLE_HELPER_STATUSES: ReadonlySet<PresenceStatus> = new Set([
  'OPEN',
  'COFFEE',
  'TREATS',
  'CARPOOL',
]);

export interface HelperSearchResult {
  query: string;
  availableHelpers: ColleaguePin[];
  focusingCount: number;
}

/**
 * "Who can help?" skill matcher:
 * Finds colleagues matching a skill/topic (e.g. "IAM", "Terraform", "Payroll")
 * and returns ONLY currently free teammates (auto-skipping Deep Focus, Quiet Break & Invisible).
 */
export function findAvailableHelpers(
  colleagues: ColleaguePin[],
  rawQuery: string,
): HelperSearchResult {
  const query = rawQuery.trim();
  const q = query.toLowerCase();
  if (!q) {
    return { query: '', availableHelpers: [], focusingCount: 0 };
  }

  const matched = colleagues.filter(
    (c) =>
      (c.status as string) !== 'INVISIBLE' &&
      c.status !== 'OFF_CAMPUS' &&
      c.status !== 'LOGGED_OUT' &&
      (c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.role.toLowerCase().includes(q) ||
        c.team.toLowerCase().includes(q) ||
        c.statusNote.toLowerCase().includes(q)),
  );

  const availableHelpers = matched.filter((c) => AVAILABLE_HELPER_STATUSES.has(c.status));
  const focusingCount = matched.length - availableHelpers.length;

  return { query, availableHelpers, focusingCount };
}

export interface EphemeralHelpFlag {
  topic: string;
  createdAtIso: string;
  expiresAtIso: string;
  ttlMinutes: number;
}

export function createHelpFlag(
  rawTopic: string,
  ttlMinutes: 15 | 30 = 15,
  now: Date = new Date(),
): EphemeralHelpFlag | null {
  const topic = rawTopic.trim().slice(0, 48);
  if (!topic) return null;
  const expires = new Date(now.getTime() + ttlMinutes * 60_000);
  return {
    topic,
    createdAtIso: now.toISOString(),
    expiresAtIso: expires.toISOString(),
    ttlMinutes,
  };
}

export function isHelpFlagActive(flag: EphemeralHelpFlag | null, now: Date = new Date()): boolean {
  if (!flag) return false;
  return new Date(flag.expiresAtIso).getTime() > now.getTime();
}

export function formatHelpFlagRemaining(flag: EphemeralHelpFlag, now: Date = new Date()): string {
  const diffMs = Math.max(0, new Date(flag.expiresAtIso).getTime() - now.getTime());
  const mins = Math.ceil(diffMs / 60_000);
  return mins <= 1 ? '<1m left' : `${mins}m left`;
}

export interface DeskStickyNote {
  id: string;
  targetColleagueId: string;
  authorName: string;
  text: string;
  createdAtIso: string;
  expiresAtIso: string;
}

export function createDeskStickyNote(
  targetColleagueId: string,
  authorName: string,
  rawText: string,
  now: Date = new Date(),
): DeskStickyNote | null {
  const text = rawText.trim().slice(0, 120);
  if (!text || !targetColleagueId) return null;
  return {
    id: `note-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    targetColleagueId,
    authorName: authorName.trim() || 'Teammate',
    text,
    createdAtIso: now.toISOString(),
    expiresAtIso: new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
  };
}

export function getActiveNotesForColleague(
  notes: DeskStickyNote[],
  colleagueId: string,
  now: Date = new Date(),
): DeskStickyNote[] {
  const nowMs = now.getTime();
  return notes.filter(
    (n) => n.targetColleagueId === colleagueId && new Date(n.expiresAtIso).getTime() > nowMs,
  );
}

export interface SilentKnock {
  id: string;
  targetColleagueId: string;
  fromName: string;
  topic: string;
  queuedAtIso: string;
}

export function createSilentKnock(
  targetColleagueId: string,
  fromName: string,
  rawTopic: string,
  now: Date = new Date(),
): SilentKnock {
  return {
    id: `knock-${now.getTime()}`,
    targetColleagueId,
    fromName: fromName.trim() || 'Teammate',
    topic: rawTopic.trim().slice(0, 60) || 'Quick question when you are free',
    queuedAtIso: now.toISOString(),
  };
}

export interface TeamPlantState {
  stage: 'SEEDLING' | 'SPROUT' | 'MONSTERA' | 'CANOPY';
  label: string;
  collectiveHelps: number;
  nextThreshold: number | null;
}

/**
 * Collective Team Plant — grows purely from shared acts of helping each other.
 * Zero individual scores, rankings, or surveillance metrics.
 */
export function computeTeamPlantStage(collectiveHelps: number): TeamPlantState {
  const count = Math.max(0, Math.floor(collectiveHelps));
  if (count >= 9) {
    return { stage: 'CANOPY', label: 'Blooming Canopy', collectiveHelps: count, nextThreshold: null };
  }
  if (count >= 5) {
    return { stage: 'MONSTERA', label: 'Thriving Monstera', collectiveHelps: count, nextThreshold: 9 };
  }
  if (count >= 2) {
    return { stage: 'SPROUT', label: 'Growing Sprout', collectiveHelps: count, nextThreshold: 5 };
  }
  return { stage: 'SEEDLING', label: 'Office Seedling', collectiveHelps: count, nextThreshold: 2 };
}
