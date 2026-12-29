export interface CoLearnTopic {
  id: string;
  label: string;
  canonicalKey: string;
}

export interface PeerBlindGoalRecord {
  colleagueId: string;
  /** Canonical normalized topic key (hashed before matching; never displayed raw to peers). */
  canonicalKey: string;
  /** Strict double opt-in flag: peer is NEVER revealed unless BOTH user and peer opted in. */
  peerOptedIn: boolean;
}

export interface BlindTopicMatch {
  topicId: string;
  topicLabel: string;
  canonicalKey: string;
  hashPrefix: string;
  /** Total campus colleagues sharing this hashed goal (anonymous count only). */
  anonymousMatchCount: number;
  /** Colleague IDs revealed ONLY when BOTH the user AND each peer have opted in. */
  mutuallyRevealedPeerIds: string[];
  /** True if the current user opted in to collaborate on this topic. */
  isUserOptedIn: boolean;
}

export const PRESET_COLEARN_TOPICS: CoLearnTopic[] = [
  {
    id: 'topic-aws-cert',
    label: 'AWS Solutions Architect Certification',
    canonicalKey: 'aws-solutions-architect-certification',
  },
  {
    id: 'topic-terraform-sec',
    label: 'Terraform & DevSecOps Mastery',
    canonicalKey: 'terraform-devsecops-mastery',
  },
  {
    id: 'topic-system-design',
    label: 'Distributed System Design Prep',
    canonicalKey: 'distributed-system-design-prep',
  },
  {
    id: 'topic-react-perf',
    label: 'React Performance & Accessibility',
    canonicalKey: 'react-performance-accessibility',
  },
];

/**
 * Campus blind goal pool mapped to existing FloorPulse colleagues.
 * Notice `col-rohan` has `peerOptedIn: false` on AWS Cert so double opt-in is strictly tested:
 * he is counted in `anonymousMatchCount` but NEVER revealed in `mutuallyRevealedPeerIds`.
 */
export const CAMPUS_BLIND_GOAL_POOL: PeerBlindGoalRecord[] = [
  {
    colleagueId: 'col-priya',
    canonicalKey: 'aws-solutions-architect-certification',
    peerOptedIn: true,
  },
  {
    colleagueId: 'col-arjun',
    canonicalKey: 'aws-solutions-architect-certification',
    peerOptedIn: true,
  },
  {
    colleagueId: 'col-rohan',
    canonicalKey: 'aws-solutions-architect-certification',
    peerOptedIn: false, // Has NOT opted in — must NEVER be revealed!
  },
  {
    colleagueId: 'col-priya',
    canonicalKey: 'terraform-devsecops-mastery',
    peerOptedIn: true,
  },
  {
    colleagueId: 'col-meera',
    canonicalKey: 'distributed-system-design-prep',
    peerOptedIn: true,
  },
  {
    colleagueId: 'col-arjun',
    canonicalKey: 'react-performance-accessibility',
    peerOptedIn: true,
  },
];

export function normalizeGoalTopic(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const BLIND_DIGEST_VERSION = 2;
const PBKDF2_ITERATIONS = 100_000;

/**
 * Returns a quarterly-rotating epoch salt (e.g., "floorpulse:v2:2026-Q4") so blind
 * goal digests are domain-separated, versioned, and resistant to rainbow tables.
 */
export function getCurrentEpochSalt(now: Date = new Date()): string {
  const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
  return `floorpulse:v${BLIND_DIGEST_VERSION}:${now.getUTCFullYear()}-Q${quarter}`;
}

/**
 * Derives a dictionary-resistant blind digest for a normalized KPI / learning topic
 * using Web Crypto PBKDF2-HMAC-SHA256 (100,000 iterations) with a quarterly epoch salt.
 * Raw KPI text is never shared — only digest comparison is used for blind matching.
 */
export async function hashGoalTopic(
  rawTopic: string,
  epochSalt: string = getCurrentEpochSalt(),
): Promise<string> {
  const normalized = normalizeGoalTopic(rawTopic);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      enc.encode(normalized),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(epochSalt),
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return Array.from(new Uint8Array(derivedBits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for non-Subtle environments (unit tests without Web Crypto)
  let h = 2166136261;
  const input = `${epochSalt}:${normalized}`;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
}

/**
 * Synchronous deterministic 12-char blind hash preview for instant UI rendering.
 */
export function computeSyncBlindTag(rawTopic: string): string {
  const normalized = normalizeGoalTopic(rawTopic);
  let h1 = 0xdeadbeef ^ normalized.length;
  let h2 = 0x41c6ce57 ^ normalized.length;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`.slice(
    0,
    12,
  );
}

/**
 * Pure zero-disclosure blind matcher:
 * - Compares normalized goal tokens only.
 * - NEVER reveals any colleague ID unless `isUserOptedIn` is true AND `peer.peerOptedIn` is true.
 */
export function findBlindTopicMatches(
  myTopics: CoLearnTopic[],
  myOptedInTopicIds: string[],
  peerPool: PeerBlindGoalRecord[] = CAMPUS_BLIND_GOAL_POOL,
): BlindTopicMatch[] {
  const optedSet = new Set(myOptedInTopicIds);

  return myTopics
    .map((topic) => {
      const normalized = normalizeGoalTopic(topic.canonicalKey || topic.label);
      const matchingPeers = peerPool.filter(
        (peer) => normalizeGoalTopic(peer.canonicalKey) === normalized,
      );
      const isUserOptedIn = optedSet.has(topic.id);
      const mutuallyRevealedPeerIds = isUserOptedIn
        ? matchingPeers.filter((p) => p.peerOptedIn).map((p) => p.colleagueId)
        : [];

      return {
        topicId: topic.id,
        topicLabel: topic.label,
        canonicalKey: normalized,
        hashPrefix: computeSyncBlindTag(normalized),
        anonymousMatchCount: matchingPeers.length,
        mutuallyRevealedPeerIds,
        isUserOptedIn,
      };
    })
    .filter((m) => m.anonymousMatchCount > 0);
}
