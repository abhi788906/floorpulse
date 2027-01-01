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

const PERSONA_REPLIES: Record<
  string,
  { coffee: string; help: string; greet: string; general: string }
> = {
  'col-priya': {
    coffee: 'Just wrapping an IAM review — see you at the espresso bar in 5!',
    help: 'Happy to pair on AWS IAM or Terraform — pull up a chair!',
    greet: 'Hey! Good to see you on Floor 4 today.',
    general: 'Ping me if you want a quick architecture sanity-check.',
  },
  'col-rohan': {
    coffee: 'Grabbing masala chai from Floor 1 bakery — want a samosa too?',
    help: 'Can help debug Kubernetes or CI pipelines right after this standup.',
    greet: 'Yo! How is the sprint looking on your end?',
    general: 'Always down for a quick 5-minute whiteboard session!',
  },
  'col-ananya': {
    coffee: 'Already brewed pour-over at the lounge — come grab a cup!',
    help: 'I can walk through React / accessibility tokens whenever you are ready.',
    greet: 'Hey there! Loving the quiet energy on this floor today.',
    general: 'Drop a sticky note on my desk anytime if I step away.',
  },
  'col-vikram': {
    coffee: 'Filter coffee run? I am in right after this deployment finishes.',
    help: 'Bring your Terraform plan over — happy to review security rules.',
    greet: 'Hey! Welcome back to campus.',
    general: 'Let me know if you need a second pair of eyes on anything.',
  },
  'col-kavya': {
    coffee: 'Let’s do a quick tea break on the Floor 5 terrace!',
    help: 'Need payroll, onboarding, or HR guidance? Walk right over.',
    greet: 'Hi! Hope your week is off to a smooth start.',
    general: 'Always happy to help connect you with the right team.',
  },
};

export function pickNearbyColleagueReply(
  nearby: ColleaguePin[],
  spokenText: string,
): { colleague: ColleaguePin; reply: string } | null {
  // Never fabricate a bot reply on behalf of a real signed-in multiplayer human (`live-*`)!
  const openSamplePeers = nearby.filter(
    (c) =>
      !c.id.startsWith('live-') &&
      (c.status === 'OPEN' || c.status === 'COFFEE' || c.status === 'TREATS' || c.status === 'CARPOOL'),
  );
  if (openSamplePeers.length === 0) return null;

  const lower = spokenText.toLowerCase();
  const responder = openSamplePeers[0];
  const profile = PERSONA_REPLIES[responder.id];
  const primarySkill = responder.skills[0] || responder.role;

  if (lower.includes('coffee') || lower.includes('chai') || lower.includes('tea')) {
    return {
      colleague: responder,
      reply: profile?.coffee ?? `On my way to ${responder.floorId} pantry — catch you there!`,
    };
  }
  if (lower.includes('help') || lower.includes('iam') || lower.includes('terraform') || lower.includes('stuck')) {
    return {
      colleague: responder,
      reply: profile?.help ?? `I can help with ${primarySkill} — walk over for 10 mins!`,
    };
  }
  if (lower.includes('wave') || lower.includes('hi') || lower.includes('hey') || lower.includes('hello')) {
    return {
      colleague: responder,
      reply: profile?.greet ?? `Hey from ${responder.floorId}! (${responder.role})`,
    };
  }
  return {
    colleague: responder,
    reply: profile?.general ?? `Heard you nearby on ${responder.floorId} — happy to chat about ${primarySkill}!`,
  };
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

export type AvatarFacing = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export function computeFacingDirection(
  from: GridPoint,
  to: GridPoint,
  fallback: AvatarFacing = 'DOWN',
): AvatarFacing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'RIGHT' : 'LEFT';
  }
  return dy > 0 ? 'DOWN' : 'UP';
}

export interface ProximityDockSummary {
  peers: ColleaguePin[];
  primaryPeer: ColleaguePin | null;
  whisperCommand: string;
}

/**
 * Returns teammates currently within earshot sorted by closest distance,
 * powering the live proximity dock and 1-tap whisper cycling.
 */
export function getProximityDockSummary(
  colleagues: ColleaguePin[],
  floorId: FloorId,
  origin: GridPoint,
  radius: number = PROXIMITY_HEAR_RADIUS,
): ProximityDockSummary {
  const peers = findNearbyColleagues(colleagues, floorId, origin, radius).sort(
    (a, b) => manhattanDistance(a.coords, origin) - manhattanDistance(b.coords, origin),
  );
  const primaryPeer = peers[0] ?? null;
  const firstToken = primaryPeer ? primaryPeer.name.split(' ')[0].toLowerCase() : '';
  return {
    peers,
    primaryPeer,
    whisperCommand: firstToken ? `/w ${firstToken} ` : '',
  };
}
