export type ChatChannelKind = 'GROUP' | 'DM';

export interface GifSticker {
  id: string;
  label: string;
  caption: string;
  accent: string;
  badge: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderName: string;
  senderInitials: string;
  plaintext: string;
  ciphertextPreview: string;
  ivHex: string;
  gifId?: string;
  jiraKey?: string;
  bridgedTo?: 'SLACK' | 'TEAMS' | null;
  replyTo?: { senderName: string; snippet: string } | null;
  /** Maps senderName -> single chosen emoji (WhatsApp invariant: 1 reaction per user per message) */
  userReactions?: Record<string, string>;
  sentAtIso: string;
}

export type HistorySharePolicy = 'NONE_FROM_NOW' | 'LAST_24H' | 'ALL_HISTORY' | 'CUSTOM_SINCE';

export interface GroupMemberInvite {
  memberName: string;
  invitedBy: string;
  invitedAtIso: string;
  policy: HistorySharePolicy;
  visibleSinceIso: string | null;
}

export interface ChatChannel {
  id: string;
  kind: ChatChannelKind;
  name: string;
  topic: string;
  membersCount: number;
  unread: number;
  bridgeTarget: 'NONE' | 'SLACK' | 'TEAMS';
  invitedMembers?: GroupMemberInvite[];
}

export type JiraStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type JiraPriority = 'P0' | 'P1' | 'P2';

export interface JiraTicket {
  key: string;
  title: string;
  assignee: string;
  assigneeFloor: 'F1' | 'F4' | 'F5';
  status: JiraStatus;
  priority: JiraPriority;
  sprint: string;
  points: number;
}

export interface AppIntegration {
  id: string;
  name: string;
  category: 'Messaging' | 'Issue Tracking' | 'DevSecOps' | 'Calendar';
  connected: boolean;
  webhookUrl: string;
  lastSyncLabel: string;
  summary: string;
}

export const CURATED_GIFS: GifSticker[] = [
  {
    id: 'gif-ship-it',
    label: 'SHIP IT',
    caption: '5/5 CI Green — Deploying to Amplify!',
    accent: '#22d3ee',
    badge: '🚀 LIVE',
  },
  {
    id: 'gif-chai-break',
    label: 'CHAI TIME',
    caption: '10-min Filter Coffee & Gupshup!',
    accent: '#f59e0b',
    badge: '☕ BREAK',
  },
  {
    id: 'gif-lgtm',
    label: 'LGTM',
    caption: 'Zero secrets, clean PR — Approved!',
    accent: '#10b981',
    badge: '✅ MERGE',
  },
  {
    id: 'gif-sweets',
    label: 'SWEETS!',
    caption: 'Fresh treats dropped at Floor 4 Pantry',
    accent: '#fb923c',
    badge: '🍬 PANTRY',
  },
];

export const INITIAL_CHANNELS: ChatChannel[] = [
  {
    id: 'ch-cloud-sec',
    kind: 'GROUP',
    name: '#floor-4-cloud-sec',
    topic: 'AWS Amplify, Terraform IaC, Checkov & Semgrep alerts',
    membersCount: 14,
    unread: 0,
    bridgeTarget: 'SLACK',
  },
  {
    id: 'ch-sprint-jira',
    kind: 'GROUP',
    name: '#sprint-standup-jira',
    topic: 'Live Jira ticket updates, PR reviews & blocker triage',
    membersCount: 22,
    unread: 2,
    bridgeTarget: 'TEAMS',
  },
  {
    id: 'ch-coffee-treats',
    kind: 'GROUP',
    name: '#coffee-and-treats',
    topic: 'Pantry sweets drops, chai breaks & carpool check-ins',
    membersCount: 38,
    unread: 0,
    bridgeTarget: 'NONE',
  },
  {
    id: 'dm-priya',
    kind: 'DM',
    name: 'Priya Nair',
    topic: 'Principal Cloud Architect · Floor 4',
    membersCount: 2,
    unread: 1,
    bridgeTarget: 'NONE',
  },
  {
    id: 'dm-meera',
    kind: 'DM',
    name: 'Meera Iyer',
    topic: 'Engineering Manager · Floor 4',
    membersCount: 2,
    unread: 0,
    bridgeTarget: 'NONE',
  },
];

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    channelId: 'ch-cloud-sec',
    senderName: 'Priya Nair',
    senderInitials: 'PN',
    plaintext: 'Zero-key Amplify zip deploy passed Checkov, Semgrep & Trivy in 38s.',
    ciphertextPreview: '9f3a7c12e4b08d61a2c9f104e8b7d3a5',
    ivHex: '4c8e12a9f031b7d2e5a8c419',
    gifId: 'gif-ship-it',
    bridgedTo: 'SLACK',
    sentAtIso: '2026-12-27T09:30:00.000Z',
  },
  {
    id: 'msg-2',
    channelId: 'ch-sprint-jira',
    senderName: 'Meera Iyer',
    senderInitials: 'MI',
    plaintext: 'SEC-412 is ready for final review — zero off-campus coordinate leaks verified.',
    ciphertextPreview: 'c18e44b90a7f5d22e913a0b6c7d418ef',
    ivHex: '7a19f4c2b830d6e192a4c0f8',
    jiraKey: 'SEC-412',
    bridgedTo: 'TEAMS',
    sentAtIso: '2026-12-27T09:42:00.000Z',
  },
  {
    id: 'msg-3',
    channelId: 'dm-priya',
    senderName: 'Priya Nair',
    senderInitials: 'PN',
    plaintext: 'Grabbing filter coffee at Floor 4 Lounge in 5 mins if you want to sync on AMP-208!',
    ciphertextPreview: 'e74b20f19c3d8a6510b2e4c9f8a1d320',
    ivHex: '2b91e0d7a4c5f83160b9e2a4',
    gifId: 'gif-chai-break',
    bridgedTo: null,
    sentAtIso: '2026-12-27T09:50:00.000Z',
  },
];

export const INITIAL_JIRA_TICKETS: JiraTicket[] = [
  {
    key: 'SEC-412',
    title: 'Enforce allow.owner() isolation & anonymous PII strip on SafetyReport',
    assignee: 'Priya Nair',
    assigneeFloor: 'F4',
    status: 'IN_REVIEW',
    priority: 'P0',
    sprint: 'Sprint 24',
    points: 5,
  },
  {
    key: 'AMP-208',
    title: 'Zero-GitHub-key standalone AWS Amplify Terraform Hosting pipeline',
    assignee: 'Abhishek Gupta',
    assigneeFloor: 'F4',
    status: 'DONE',
    priority: 'P0',
    sprint: 'Sprint 24',
    points: 8,
  },
  {
    key: 'OPS-119',
    title: 'Multi-floor East Elevator Core A* handoff across F1, F4 & F5',
    assignee: 'Rohan Kulkarni',
    assigneeFloor: 'F4',
    status: 'IN_PROGRESS',
    priority: 'P1',
    sprint: 'Sprint 24',
    points: 5,
  },
  {
    key: 'UX-304',
    title: 'Safe Commute HTTPS-only Uber/Ola link monitor & 1-click SOS',
    assignee: 'Ananya Verma',
    assigneeFloor: 'F1',
    status: 'TODO',
    priority: 'P1',
    sprint: 'Sprint 24',
    points: 3,
  },
];

export const INITIAL_INTEGRATIONS: AppIntegration[] = [
  {
    id: 'int-slack',
    name: 'Slack Workspace Bridge (Demo)',
    category: 'Messaging',
    connected: true,
    webhookUrl: 'demo://slack-connector-preview',
    lastSyncLabel: 'Sandbox Demo',
    summary: 'Simulated preview of mirroring pod channels & Culture Beacons to Slack.',
  },
  {
    id: 'int-teams',
    name: 'Microsoft Teams Connector (Demo)',
    category: 'Messaging',
    connected: true,
    webhookUrl: 'demo://teams-connector-preview',
    lastSyncLabel: 'Sandbox Demo',
    summary: 'Simulated preview of syncing sprint cards & Deep Focus status with Teams.',
  },
  {
    id: 'int-jira',
    name: 'Jira Sprint Monitor (Demo)',
    category: 'Issue Tracking',
    connected: true,
    webhookUrl: 'demo://jira-connector-preview',
    lastSyncLabel: 'Sandbox · 4 sample tickets',
    summary: 'Interactive local preview of advancing sprint tickets & sharing into chat.',
  },
  {
    id: 'int-github',
    name: 'GitHub Actions DevSecOps',
    category: 'DevSecOps',
    connected: true,
    webhookUrl: 'https://github.com/abhi788906/floorpulse/actions',
    lastSyncLabel: 'Live CI · 5/5 Green',
    summary: 'Real Checkov, Semgrep, Trivy, Terraform Validate & Vitest CI gates on every PR.',
  },
  {
    id: 'int-calendar',
    name: 'Google Calendar Focus Sync (Planned)',
    category: 'Calendar',
    connected: false,
    webhookUrl: 'demo://calendar-oauth-planned',
    lastSyncLabel: 'Planned',
    summary: 'Roadmap: auto-switch your map aura to Deep Focus during booked meetings.',
  },
];

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Generates an ephemeral AES-256-GCM CryptoKey for client-side E2EE chat.
 */
export async function generateChannelAesKey(): Promise<CryptoKey> {
  return globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypts a chat message with real Web Crypto API AES-256-GCM.
 */
export async function encryptChatMessage(
  plaintext: string,
  key: CryptoKey,
): Promise<{ ciphertextHex: string; ivHex: string }> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded,
  );
  return {
    ciphertextHex: bytesToHex(new Uint8Array(cipherBuffer)),
    ivHex: bytesToHex(iv),
  };
}

/**
 * Decrypts an AES-256-GCM encrypted message back to plaintext.
 */
export async function decryptChatMessage(
  ciphertextHex: string,
  ivHex: string,
  key: CryptoKey,
): Promise<string> {
  const iv = hexToBytes(ivHex);
  const cipherBytes = hexToBytes(ciphertextHex);
  const plainBuffer = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipherBytes as BufferSource,
  );
  return new TextDecoder().decode(plainBuffer);
}

export function isValidIntegrationWebhook(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function advanceJiraStatus(status: JiraStatus): JiraStatus {
  const order: JiraStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
  const idx = order.indexOf(status);
  return order[(idx + 1) % order.length];
}

/**
 * WhatsApp Reaction Invariant:
 * Each user can have at most ONE emoji reaction per message.
 * Clicking the same emoji removes it; clicking a different emoji replaces it.
 */
export function toggleUserReaction(
  current: Record<string, string> | undefined,
  userName: string,
  emoji: string,
): Record<string, string> {
  const next = { ...(current ?? {}) };
  if (next[userName] === emoji) {
    delete next[userName];
  } else {
    next[userName] = emoji;
  }
  return next;
}

export function summarizeReactions(
  userReactions: Record<string, string> | undefined,
): Array<{ emoji: string; count: number }> {
  if (!userReactions) return [];
  const counts = new Map<string, number>();
  for (const emoji of Object.values(userReactions)) {
    counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([emoji, count]) => ({ emoji, count }));
}

/**
 * Resolves the exact ISO cutoff timestamp for a group invitee's readable chat history.
 * Returns `null` only when the inviter explicitly grants `ALL_HISTORY`.
 */
export function resolveHistoryCutoffIso(
  policy: HistorySharePolicy,
  now: Date = new Date(),
  customSinceIso?: string | null,
): string | null {
  if (policy === 'ALL_HISTORY') return null;
  if (policy === 'LAST_24H') {
    return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  }
  if (policy === 'CUSTOM_SINCE' && customSinceIso) {
    const parsed = new Date(customSinceIso);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return now.toISOString();
}

/**
 * Enforces inviter-controlled chat history visibility for invited group members.
 */
export function filterMessagesByHistoryAccess(
  messages: ChatMessage[],
  visibleSinceIso: string | null,
): ChatMessage[] {
  if (!visibleSinceIso) return messages;
  const cutoffMs = new Date(visibleSinceIso).getTime();
  if (Number.isNaN(cutoffMs)) return messages;
  return messages.filter((m) => new Date(m.sentAtIso).getTime() >= cutoffMs);
}
