import type { FloorId, GridPoint } from '../data/officeFloorplan';

export type CompanionSpecies = 'KODA_OWL' | 'NORI_FOX' | 'MILO_SPROUT';
export type CompanionStage = 'HATCHLING' | 'EXPLORER' | 'GUIDE' | 'RADIANT';

export interface CompanionProfile {
  species: CompanionSpecies;
  name: string;
  accent: string;
  tagline: string;
}

export const COMPANION_CATALOG: Record<CompanionSpecies, CompanionProfile> = {
  KODA_OWL: {
    species: 'KODA_OWL',
    name: 'Koda',
    accent: '#38bdf8',
    tagline: 'Knowledge Owl — loves runbooks & IAM rescues',
  },
  NORI_FOX: {
    species: 'NORI_FOX',
    name: 'Nori',
    accent: '#f59e0b',
    tagline: 'Cloud Fox — guides cross-floor collaborations',
  },
  MILO_SPROUT: {
    species: 'MILO_SPROUT',
    name: 'Milo',
    accent: '#10b981',
    tagline: 'Garden Sprout — thrives on desk notes & kindness',
  },
};

export const AVATAR_OUTFIT_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'cyan', label: 'Sky Cyan', hex: '#06b6d4' },
  { id: 'emerald', label: 'Sage Emerald', hex: '#10b981' },
  { id: 'amber', label: 'Warm Amber', hex: '#f59e0b' },
  { id: 'indigo', label: 'Deep Indigo', hex: '#6366f1' },
  { id: 'rose', label: 'Coral Rose', hex: '#f43f5e' },
];

export interface CooperativeGuild {
  id: string;
  name: string;
  crestColor: string;
  motto: string;
}

export const COOPERATIVE_GUILDS: CooperativeGuild[] = [
  {
    id: 'guild-cloud-sec',
    name: 'Cloud Security Guild',
    crestColor: '#22d3ee',
    motto: 'Least privilege, zero surveillance',
  },
  {
    id: 'guild-frontend',
    name: 'Frontend Craft Guild',
    crestColor: '#818cf8',
    motto: 'Fast, accessible, calm interfaces',
  },
  {
    id: 'guild-sre',
    name: 'Reliability & FinOps Guild',
    crestColor: '#f59e0b',
    motto: 'Resilient systems, zero surprise bills',
  },
  {
    id: 'guild-people',
    name: 'People & Culture Guild',
    crestColor: '#10b981',
    motto: 'Warm onboarding & safe commutes',
  },
];

export function computeCompanionStage(collectiveHelps: number): {
  stage: CompanionStage;
  label: string;
} {
  if (collectiveHelps >= 9) return { stage: 'RADIANT', label: 'Radiant Companion' };
  if (collectiveHelps >= 5) return { stage: 'GUIDE', label: 'Campus Guide' };
  if (collectiveHelps >= 2) return { stage: 'EXPLORER', label: 'Floor Explorer' };
  return { stage: 'HATCHLING', label: 'Desk Hatchling' };
}

export interface KnowledgeRunbook {
  id: string;
  title: string;
  category: 'IAM' | 'Onboarding' | 'Postgres RLS' | 'Payroll & HR' | 'Incident';
  ownerId: string;
  ownerName: string;
  floorId: FloorId;
  summary: string;
  tags: string[];
}

export const CAMPUS_KNOWLEDGE_LIBRARY: KnowledgeRunbook[] = [
  {
    id: 'kb-iam',
    title: 'AWS IAM Least-Privilege & Amplify Gen 3 Guide',
    category: 'IAM',
    ownerId: 'col-priya',
    ownerName: 'Priya Nair',
    floorId: 'F4',
    summary: 'Scoped session policies, zero long-lived access keys, and publishable vs secret key rules.',
    tags: ['iam', 'aws', 'amplify', 'security', 'terraform'],
  },
  {
    id: 'kb-rls',
    title: 'PostgreSQL 17 Row-Level Security Checklist',
    category: 'Postgres RLS',
    ownerId: 'col-priya',
    ownerName: 'Priya Nair',
    floorId: 'F4',
    summary: 'Verify zero anon grants, owner-only SELECT policies, and off-campus CHECK constraints.',
    tags: ['postgres', 'rls', 'sql', 'privacy', 'security'],
  },
  {
    id: 'kb-onboarding',
    title: 'New-Joiner Day-1 Laptop, Badge & Payroll Trail',
    category: 'Onboarding',
    ownerId: 'col-ananya',
    ownerName: 'Ananya Verma',
    floorId: 'F1',
    summary: 'Pick up your laptop at F1 IT Desk, register benefits at People Ops, and meet your mentor on F4.',
    tags: ['laptop', 'onboarding', 'payroll', 'hr', 'badge', 'new joiner'],
  },
  {
    id: 'kb-sre',
    title: 'Zero-Drama Incident Postmortem & Runbook',
    category: 'Incident',
    ownerId: 'col-rohan',
    ownerName: 'Rohan Kulkarni',
    floorId: 'F4',
    summary: 'Blameless incident timeline template, CloudWatch triage, and polite Deep Focus escalation.',
    tags: ['incident', 'sre', 'kubernetes', 'cloudwatch', 'postmortem'],
  },
];

export function searchKnowledgeLibrary(rawQuery: string): KnowledgeRunbook[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return CAMPUS_KNOWLEDGE_LIBRARY;
  return CAMPUS_KNOWLEDGE_LIBRARY.filter(
    (kb) =>
      kb.title.toLowerCase().includes(q) ||
      kb.category.toLowerCase().includes(q) ||
      kb.summary.toLowerCase().includes(q) ||
      kb.tags.some((t) => t.includes(q)),
  );
}

export interface ReceptionGuideAnswer {
  answer: string;
  targetFloor?: FloorId;
  targetCoords?: GridPoint;
  targetColleagueId?: string;
  actionLabel?: string;
}

/**
 * Deterministic, zero-cost Reception Guide NPC (never sends private PII to external AI).
 */
export function askReceptionGuideNpc(rawQuestion: string): ReceptionGuideAnswer {
  const q = rawQuestion.trim().toLowerCase();
  if (!q) {
    return {
      answer:
        'Welcome to FloorPulse! Ask me where to get a laptop, who can help with IAM or payroll, how off-campus wipe works, or where the Safe Cab Bay is.',
    };
  }
  if (/\b(laptop|badge|it|payroll|hr|onboarding)\b/.test(q)) {
    return {
      answer:
        'Head to Floor 1 People Ops & IT Desk — Ananya Verma is open to help with laptops, badges, and payroll onboarding.',
      targetFloor: 'F1',
      targetCoords: { x: 9, y: 3 },
      targetColleagueId: 'col-ananya',
      actionLabel: 'Route to Floor 1 People Ops',
    };
  }
  if (/\b(iam|terraform|aws|rls|security|postgres)\b/.test(q)) {
    return {
      answer:
        'Priya Nair in Floor 4 Cloud Sec Pod is currently OPEN and lists AWS IAM, Terraform, and Amplify Gen 3.',
      targetFloor: 'F4',
      targetCoords: { x: 2, y: 3 },
      targetColleagueId: 'col-priya',
      actionLabel: 'Route to Priya (Floor 4)',
    };
  }
  if (q.includes('cab') || q.includes('commute') || q.includes('carpool') || q.includes('ride')) {
    return {
      answer:
        'The Safe Cab Bay is on Floor 1 (bottom-right). You can verify 4-digit boarding OTPs, reserve carpool seats, or open direct 112 quick-dial.',
      targetFloor: 'F1',
      targetCoords: { x: 16, y: 11 },
      targetColleagueId: 'col-kabir',
      actionLabel: 'Route to Floor 1 Cab Bay',
    };
  }
  if (q.includes('coffee') || q.includes('chai') || q.includes('sweet') || q.includes('treat') || q.includes('pantry')) {
    return {
      answer:
        'Floor 4 has both the Coffee Gupshup Lounge (bottom-left) and Pantry Treats (top-right). Arjun is heading for filter coffee!',
      targetFloor: 'F4',
      targetCoords: { x: 2, y: 11 },
      targetColleagueId: 'col-arjun',
      actionLabel: 'Route to Coffee Lounge (F4)',
    };
  }
  if (q.includes('wipe') || q.includes('privacy') || q.includes('invisible') || q.includes('track')) {
    return {
      answer:
        'FloorPulse is strictly opt-in: switch your aura to "Invisible (Hide Me)" anytime, or click "Leave Office (Auto-Wipe)" to null desk coordinates in PostgreSQL 17 and receive a SHA-256 wipe receipt.',
    };
  }
  return {
    answer:
      'Try searching a skill in "Who can help?" above (like IAM, Terraform, Payroll, or React), or open the Knowledge Library to browse runbooks and domain owners.',
  };
}

export interface CollectiveAchievement {
  id: string;
  title: string;
  unlocked: boolean;
  requirement: string;
}

export function computeCollectiveAchievements(input: {
  visitedRoomsCount: number;
  collectiveHelps: number;
  hasActiveHelpFlag: boolean;
  stickyNotesCount: number;
}): CollectiveAchievement[] {
  return [
    {
      id: 'ach-explorer',
      title: 'Campus Explorer',
      unlocked: input.visitedRoomsCount >= 2,
      requirement: 'Visit 2+ rooms on the map',
    },
    {
      id: 'ach-garden',
      title: 'Sprout Caretakers',
      unlocked: input.collectiveHelps >= 2,
      requirement: '2+ collective team helps',
    },
    {
      id: 'ach-notes',
      title: 'Desk Note Crafter',
      unlocked: input.stickyNotesCount >= 2,
      requirement: 'Leave a desk sticky note',
    },
    {
      id: 'ach-rescue',
      title: 'Rescue Beacon',
      unlocked: input.hasActiveHelpFlag || input.collectiveHelps >= 4,
      requirement: 'Raise a Help Flag or reach 4 team helps',
    },
  ];
}
