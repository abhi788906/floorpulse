import type { ColleaguePin, FloorId, GridPoint } from '../data/officeFloorplan';

export const PROXIMITY_HEAR_RADIUS = 5;

export interface GameEmote {
  key: '1' | '2' | '3' | '4' | '5';
  command: string;
  badge: string;
  label: string;
  bubbleText: string;
  accent: string;
}

export const GAME_EMOTES: GameEmote[] = [
  { key: '1', command: '/wave', badge: 'WAVE', label: 'Wave', bubbleText: 'Waves hello!', accent: '#22d3ee' },
  { key: '2', command: '/coffee', badge: 'CHAI', label: 'Coffee?', bubbleText: 'Coffee / chai run?', accent: '#38bdf8' },
  { key: '3', command: '/cheers', badge: 'GG', label: 'Celebrate', bubbleText: 'Awesome teamwork!', accent: '#10b981' },
  { key: '4', command: '/idea', badge: 'IDEA', label: 'Idea', bubbleText: 'Quick idea to share!', accent: '#f59e0b' },
  { key: '5', command: '/highfive', badge: 'HI-5', label: 'High-Five', bubbleText: 'High-five!', accent: '#a78bfa' },
];

export type ParsedGameChat =
  | { kind: 'EMPTY' }
  | { kind: 'PROXIMITY'; text: string }
  | { kind: 'WHISPER'; targetQuery: string; text: string }
  | { kind: 'HELP_FLAG'; topic: string }
  | { kind: 'SIT_OPEN_SEAT' }
  | { kind: 'EMOTE'; emote: GameEmote };

export function parseGameChatCommand(rawInput: string): ParsedGameChat {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'EMPTY' };

  if (trimmed.startsWith('/')) {
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === '/w' || cmd === '/whisper') {
      const targetQuery = (parts[1] || '').trim();
      const text = parts.slice(2).join(' ').trim().slice(0, 120);
      if (!targetQuery || !text) return { kind: 'EMPTY' };
      return { kind: 'WHISPER', targetQuery, text };
    }

    if (cmd === '/help') {
      const topic = parts.slice(1).join(' ').trim().slice(0, 48);
      if (!topic) return { kind: 'EMPTY' };
      return { kind: 'HELP_FLAG', topic };
    }

    if (cmd === '/sit' || cmd === '/joinme') {
      return { kind: 'SIT_OPEN_SEAT' };
    }

    const emote = GAME_EMOTES.find((e) => e.command === cmd);
    if (emote) {
      return { kind: 'EMOTE', emote };
    }
  }

  return { kind: 'PROXIMITY', text: trimmed.slice(0, 110) };
}

export function manhattanDistance(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Proximity hearing radius: colleagues on the same floor within 5 Manhattan tiles
 * can hear your local map bubble (excluding Invisible, Off-Campus & Logged-Out).
 */
export function findNearbyColleagues(
  colleagues: ColleaguePin[],
  floorId: FloorId,
  origin: GridPoint,
  radius: number = PROXIMITY_HEAR_RADIUS,
): ColleaguePin[] {
  return colleagues.filter(
    (c) =>
      c.floorId === floorId &&
      c.status !== 'INVISIBLE' &&
      c.status !== 'OFF_CAMPUS' &&
      c.status !== 'LOGGED_OUT' &&
      manhattanDistance(c.coords, origin) <= radius,
  );
}

export interface SpeechBubbleState {
  actorId: string; // 'SELF' or colleague.id
  authorName: string;
  text: string;
  accent: string;
  expiresAtMs: number;
}

export interface ProximityLogEntry {
  id: string;
  kind: 'PROXIMITY' | 'WHISPER' | 'EMOTE' | 'SYSTEM';
  author: string;
  text: string;
  meta?: string;
}

export function pickNearbyColleagueReply(
  nearby: ColleaguePin[],
  spokenText: string,
): { colleague: ColleaguePin; reply: string } | null {
  const openPeers = nearby.filter(
    (c) => c.status === 'OPEN' || c.status === 'COFFEE' || c.status === 'TREATS' || c.status === 'CARPOOL',
  );
  if (openPeers.length === 0) return null;

  const lower = spokenText.toLowerCase();
  const responder = openPeers[0];

  if (lower.includes('coffee') || lower.includes('chai')) {
    return { colleague: responder, reply: 'Count me in! Meet you at the lounge.' };
  }
  if (lower.includes('help') || lower.includes('iam') || lower.includes('terraform') || lower.includes('stuck')) {
    return { colleague: responder, reply: 'I have 10 mins free — walk over!' };
  }
  if (lower.includes('wave') || lower.includes('hi') || lower.includes('hey') || lower.includes('hello')) {
    return { colleague: responder, reply: `Hey! Welcome to ${responder.floorId}.` };
  }
  return { colleague: responder, reply: 'Heard you nearby — happy to sync!' };
}

export interface ActiveGameQuest {
  id: string;
  title: string;
  hint: string;
  current: number;
  target: number;
  completed: boolean;
}

/**
 * Cooperative workplace quests — reward exploration, kindness & unblocking teammates.
 * Zero individual scores, zero hours-online tracking, zero surveillance.
 */
export function computeActiveGameQuests(input: {
  visitedRoomsCount: number;
  proximityMessagesSent: number;
  stickyNotesCount: number;
  collectiveHelps: number;
}): ActiveGameQuest[] {
  return [
    {
      id: 'q-chat',
      title: 'Say Hi on the Floor',
      hint: 'Press Enter to send a proximity bubble or emote (1-5)',
      current: Math.min(1, input.proximityMessagesSent),
      target: 1,
      completed: input.proximityMessagesSent >= 1,
    },
    {
      id: 'q-explore',
      title: 'Campus Explorer',
      hint: 'Walk into 3 different rooms using WASD or click',
      current: Math.min(3, input.visitedRoomsCount),
      target: 3,
      completed: input.visitedRoomsCount >= 3,
    },
    {
      id: 'q-help',
      title: 'Grow the Team Plant',
      hint: 'Complete 3 cooperative helps, knocks, or Help Flags',
      current: Math.min(3, input.collectiveHelps),
      target: 3,
      completed: input.collectiveHelps >= 3,
    },
    {
      id: 'q-note',
      title: 'Desk Note Kindness',
      hint: 'Leave a 24h sticky note on a teammate’s desk',
      current: Math.min(2, input.stickyNotesCount),
      target: 2,
      completed: input.stickyNotesCount >= 2,
    },
  ];
}
