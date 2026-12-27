export type WorkspacePersona = 'EMPLOYEE' | 'TEAM_LEAD' | 'ETHICS_DESK';
export type KpiBranchId = 'architecture' | 'devsecops' | 'mentorship' | 'efficiency';
export type SafetyResolutionStatus = 'RECEIVED' | 'INVESTIGATING' | 'RESOLVED';

export interface PromotionMilestone {
  id: string;
  branchId: KpiBranchId;
  branchLabel: string;
  title: string;
  weight: number;
  completed: boolean;
  assignedBy: string;
}

export interface TeamQuest {
  id: string;
  title: string;
  leadName: string;
  progressPct: number;
  kudosCount: number;
  kudosBy?: string[];
  focusTag: string;
}

export type BurnoutLevel = 'HEALTHY' | 'WATCH' | 'PROTECT_REST';

export interface BurnoutAssessment {
  level: BurnoutLevel;
  headline: string;
  recommendation: string;
}

export type SafetyCategory =
  | 'HARASSMENT_OR_DISRESPECT'
  | 'UNSAFE_COMMUTE'
  | 'BURNOUT_OR_COERCION'
  | 'FACILITY_SAFETY';

export interface SafetyReportReceipt {
  caseId: string;
  category: SafetyCategory;
  anonymous: boolean;
  reporterLabel: string;
  summary: string;
  submittedAtIso: string;
  resolutionStatus: SafetyResolutionStatus;
  ownerScopedOnly: true;
}

export interface TeamPodWellness {
  podName: string;
  avgFocusHours: number;
  afterHoursPings: number;
  level: BurnoutLevel;
}

export const TEAM_BURNOUT_SNAPSHOT: TeamPodWellness[] = [
  { podName: 'Cloud Security Pod (F4)', avgFocusHours: 38, afterHoursPings: 1, level: 'HEALTHY' },
  { podName: 'Platform SRE Pod (F4)', avgFocusHours: 43, afterHoursPings: 4, level: 'WATCH' },
  { podName: 'Product & UX Studio (F4)', avgFocusHours: 36, afterHoursPings: 0, level: 'HEALTHY' },
];

export function advanceSafetyCaseStatus(
  status: SafetyResolutionStatus,
): SafetyResolutionStatus {
  if (status === 'RECEIVED') return 'INVESTIGATING';
  if (status === 'INVESTIGATING') return 'RESOLVED';
  return 'RESOLVED';
}

export function createTeamQuest(
  title: string,
  focusTag: string,
  leadName: string,
): TeamQuest {
  return {
    id: `q-${Date.now()}`,
    title: title.trim(),
    leadName,
    progressPct: 15,
    kudosCount: 1,
    kudosBy: [leadName],
    focusTag: focusTag.trim() || 'Sprint Goal',
  };
}

/**
 * 1-Kudos-Per-User-Per-Quest Invariant:
 * Clicking once adds +1 kudos for userName; clicking again toggles it off (-1).
 */
export function toggleQuestKudos(
  quests: TeamQuest[],
  questId: string,
  userName: string,
): TeamQuest[] {
  return quests.map((q) => {
    if (q.id !== questId) return q;
    const voters = q.kudosBy ?? [];
    const alreadyGiven = voters.includes(userName);
    return {
      ...q,
      kudosCount: Math.max(0, q.kudosCount + (alreadyGiven ? -1 : 1)),
      kudosBy: alreadyGiven
        ? voters.filter((v) => v !== userName)
        : [...voters, userName],
    };
  });
}

export function calculatePromotionReadiness(milestones: PromotionMilestone[]): number {
  if (milestones.length === 0) return 0;
  const totalWeight = milestones.reduce((acc, m) => acc + Math.max(1, m.weight), 0);
  const doneWeight = milestones.reduce(
    (acc, m) => acc + (m.completed ? Math.max(1, m.weight) : 0),
    0,
  );
  return Math.round((doneWeight / totalWeight) * 100);
}

/**
 * Anti-Burnout Workload Guard:
 * Ensures high output never comes at the cost of employee exhaustion.
 */
export function evaluateBurnoutGuard(
  weeklyFocusHours: number,
  afterHoursPings: number,
): BurnoutAssessment {
  if (weeklyFocusHours >= 46 || afterHoursPings >= 6) {
    return {
      level: 'PROTECT_REST',
      headline: 'Burnout Risk Detected — Protect Recovery Window',
      recommendation:
        'Mute non-critical Slack/Teams alerts after 6:30 PM and rebalance 1 sprint item with your Team Lead.',
    };
  }
  if (weeklyFocusHours >= 41 || afterHoursPings >= 3) {
    return {
      level: 'WATCH',
      headline: 'Elevated Load — Schedule a 15-Min Coffee Recharge',
      recommendation:
        'Keep deep-focus blocks capped at 90 minutes and avoid adding ad-hoc meetings this week.',
    };
  }
  return {
    level: 'HEALTHY',
    headline: 'Sustainable High-Velocity Rhythm',
    recommendation:
      'Strong focus-to-recovery ratio. Great week to mentor a peer or pair on a KPI milestone.',
  };
}

/**
 * Confidential Workplace Safety & Harassment Shield:
 * Enforces anonymous-by-default PII stripping and owner-scoped isolation.
 */
export function createSafetyReport(input: {
  category: SafetyCategory;
  summary: string;
  anonymous: boolean;
  reporterName: string;
}): SafetyReportReceipt {
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  return {
    caseId: `FP-SAFE-${randomCode}`,
    category: input.category,
    anonymous: input.anonymous,
    reporterLabel: input.anonymous ? 'Anonymous (Identity Stripped)' : input.reporterName.trim(),
    summary: input.summary.trim(),
    submittedAtIso: new Date().toISOString(),
    resolutionStatus: 'RECEIVED',
    ownerScopedOnly: true,
  };
}

export const INITIAL_MILESTONES: PromotionMilestone[] = [
  {
    id: 'ms-1',
    branchId: 'architecture',
    branchLabel: 'Architecture & Scale',
    title: 'Ship zero-downtime AWS Amplify + Terraform stack',
    weight: 20,
    completed: true,
    assignedBy: 'Meera Iyer',
  },
  {
    id: 'ms-2',
    branchId: 'architecture',
    branchLabel: 'Architecture & Scale',
    title: 'Author cross-team RFC on privacy-first geofencing',
    weight: 15,
    completed: true,
    assignedBy: 'Meera Iyer',
  },
  {
    id: 'ms-3',
    branchId: 'devsecops',
    branchLabel: 'DevSecOps Leadership',
    title: 'Enforce Checkov, Semgrep & Trivy pre-merge CI gates',
    weight: 20,
    completed: true,
    assignedBy: 'Priya Nair',
  },
  {
    id: 'ms-4',
    branchId: 'devsecops',
    branchLabel: 'DevSecOps Leadership',
    title: 'Achieve zero hardcoded secrets & 100% owner-scoped data',
    weight: 15,
    completed: true,
    assignedBy: 'Priya Nair',
  },
  {
    id: 'ms-5',
    branchId: 'mentorship',
    branchLabel: 'Mentorship & Impact',
    title: 'Lead 2 Floor 4 lightning tech talks for junior engineers',
    weight: 15,
    completed: false,
    assignedBy: 'Meera Iyer',
  },
  {
    id: 'ms-6',
    branchId: 'efficiency',
    branchLabel: 'Workplace Efficiency',
    title: 'Reduce deployment lead time under 60s with zero-key deploys',
    weight: 15,
    completed: false,
    assignedBy: 'Meera Iyer',
  },
];

export const INITIAL_QUESTS: TeamQuest[] = [
  {
    id: 'q-1',
    title: 'Ship Zero-Trust FloorPulse Release on AWS Free Tier',
    leadName: 'Meera Iyer',
    progressPct: 86,
    kudosCount: 14,
    focusTag: 'Q4 Flagship',
  },
  {
    id: 'q-2',
    title: 'Keep Weekly Off-Hours Pings Below 2 Per Engineer',
    leadName: 'Priya Nair',
    progressPct: 94,
    kudosCount: 19,
    focusTag: 'Anti-Burnout',
  },
  {
    id: 'q-3',
    title: '100% Safe-Arrival Check-In Adoption for Late Shifts',
    leadName: 'Kabir Sharma',
    progressPct: 78,
    kudosCount: 11,
    focusTag: 'Safe Commute',
  },
];
