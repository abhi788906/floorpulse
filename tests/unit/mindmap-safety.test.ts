import { describe, expect, it } from 'vitest';
import {
  advanceSafetyCaseStatus,
  calculatePromotionReadiness,
  createSafetyReport,
  createTeamQuest,
  evaluateBurnoutGuard,
  INITIAL_MILESTONES,
  INITIAL_QUESTS,
  toggleQuestKudos,
} from '../../src/engine/mindmapAndSafety';

describe('Promotion Mindmap & Anti-Burnout Guard Invariants', () => {
  it('computes weighted promotion readiness percentage accurately', () => {
    const initialScore = calculatePromotionReadiness(INITIAL_MILESTONES);
    expect(initialScore).toBe(70);

    const allDone = INITIAL_MILESTONES.map((m) => ({ ...m, completed: true }));
    expect(calculatePromotionReadiness(allDone)).toBe(100);
    expect(calculatePromotionReadiness([])).toBe(0);
  });

  it('classifies healthy, watch, and burnout-protection states cleanly', () => {
    expect(evaluateBurnoutGuard(38, 1).level).toBe('HEALTHY');
    expect(evaluateBurnoutGuard(42, 2).level).toBe('WATCH');
    expect(evaluateBurnoutGuard(48, 7).level).toBe('PROTECT_REST');
  });
});

describe('Confidential Workplace Safety & Harassment Shield Invariants', () => {
  it('strips reporter identity when anonymous mode is enabled (default)', () => {
    const receipt = createSafetyReport({
      category: 'HARASSMENT_OR_DISRESPECT',
      summary: 'Repeated verbal disrespect during sprint triage.',
      anonymous: true,
      reporterName: 'Abhishek Gupta',
    });
    expect(receipt.caseId).toMatch(/^FP-SAFE-\d{4}$/);
    expect(receipt.anonymous).toBe(true);
    expect(receipt.reporterLabel).toContain('Anonymous');
    expect(receipt.reporterLabel).not.toContain('Abhishek');
    expect(receipt.ownerScopedOnly).toBe(true);
  });

  it('retains reporter name only when user explicitly opts out of anonymity', () => {
    const receipt = createSafetyReport({
      category: 'FACILITY_SAFETY',
      summary: 'Loose floor cable near Glass War Room entrance.',
      anonymous: false,
      reporterName: 'Abhishek Gupta',
    });
    expect(receipt.anonymous).toBe(false);
    expect(receipt.reporterLabel).toBe('Abhishek Gupta');
    expect(receipt.resolutionStatus).toBe('RECEIVED');
  });

  it('advances Ethics Desk case resolution cleanly and creates Team Lead quests', () => {
    expect(advanceSafetyCaseStatus('RECEIVED')).toBe('INVESTIGATING');
    expect(advanceSafetyCaseStatus('INVESTIGATING')).toBe('RESOLVED');
    expect(advanceSafetyCaseStatus('RESOLVED')).toBe('RESOLVED');

    const quest = createTeamQuest('Cut CI runtime under 20s', 'DevSecOps', 'Meera Iyer');
    expect(quest.title).toBe('Cut CI runtime under 20s');
    expect(quest.leadName).toBe('Meera Iyer');
    expect(quest.progressPct).toBeGreaterThan(0);
  });

  it('prevents duplicate kudos from the same user and toggles cleanly on second click', () => {
    const qId = INITIAL_QUESTS[0].id;
    const baseCount = INITIAL_QUESTS[0].kudosCount;

    const afterGive = toggleQuestKudos(INITIAL_QUESTS, qId, 'Abhishek Gupta');
    expect(afterGive[0].kudosCount).toBe(baseCount + 1);
    expect(afterGive[0].kudosBy).toContain('Abhishek Gupta');

    // Second click by the same user toggles off instead of incrementing again
    const afterToggleOff = toggleQuestKudos(afterGive, qId, 'Abhishek Gupta');
    expect(afterToggleOff[0].kudosCount).toBe(baseCount);
    expect(afterToggleOff[0].kudosBy).not.toContain('Abhishek Gupta');
  });
});
