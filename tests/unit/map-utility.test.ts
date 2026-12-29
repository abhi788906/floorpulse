import { describe, expect, it } from 'vitest';
import { INITIAL_COLLEAGUES } from '../../src/data/officeFloorplan';
import {
  computeTeamPlantStage,
  createDeskStickyNote,
  createHelpFlag,
  createSilentKnock,
  findAvailableHelpers,
  formatHelpFlagRemaining,
  getActiveNotesForColleague,
  isHelpFlagActive,
} from '../../src/engine/mapUtility';

describe('Map Utility Engine: Who Can Help, Help Flags, Desk Sticky Notes, Silent Knock & Team Plant', () => {
  it('highlights only free colleagues for "Who can help?" and counts focusing experts without interrupting them', () => {
    const iamRes = findAvailableHelpers(INITIAL_COLLEAGUES, 'IAM');
    expect(iamRes.availableHelpers.some((c) => c.id === 'col-priya')).toBe(true);
    expect(iamRes.focusingCount).toBe(0);

    const payrollRes = findAvailableHelpers(INITIAL_COLLEAGUES, 'payroll');
    expect(payrollRes.availableHelpers.some((c) => c.id === 'col-ananya')).toBe(true);

    // Rohan is DEEP_FOCUS on Kubernetes — must NOT appear in availableHelpers, counted in focusingCount
    const k8sRes = findAvailableHelpers(INITIAL_COLLEAGUES, 'Kubernetes');
    expect(k8sRes.availableHelpers.length).toBe(0);
    expect(k8sRes.focusingCount).toBe(1);
  });

  it('creates auto-expiring Help Flags with accurate TTL countdown', () => {
    const t0 = new Date('2026-12-30T10:00:00Z');
    const flag = createHelpFlag('Stuck on Terraform, 15m?', 15, t0);
    expect(flag).not.toBeNull();
    expect(isHelpFlagActive(flag, new Date('2026-12-30T10:10:00Z'))).toBe(true);
    expect(formatHelpFlagRemaining(flag!, new Date('2026-12-30T10:10:00Z'))).toBe('5m left');
    expect(isHelpFlagActive(flag, new Date('2026-12-30T10:16:00Z'))).toBe(false);
  });

  it('stores ephemeral Desk Sticky Notes and filters expired ones cleanly', () => {
    const t0 = new Date('2026-12-30T10:00:00Z');
    const note = createDeskStickyNote('col-priya', 'Arjun', 'Left IAM policy draft for review!', t0);
    expect(note).not.toBeNull();
    const active = getActiveNotesForColleague([note!], 'col-priya', new Date('2026-12-30T15:00:00Z'));
    expect(active.length).toBe(1);
    const expired = getActiveNotesForColleague([note!], 'col-priya', new Date('2026-12-31T12:00:00Z'));
    expect(expired.length).toBe(0);
  });

  it('creates polite Silent Knocks and grows the collective Team Plant with zero individual scores', () => {
    const knock = createSilentKnock('col-rohan', 'Arjun', 'Quick CloudWatch question');
    expect(knock.targetColleagueId).toBe('col-rohan');
    expect(knock.topic).toContain('CloudWatch');

    expect(computeTeamPlantStage(0).stage).toBe('SEEDLING');
    expect(computeTeamPlantStage(2).stage).toBe('SPROUT');
    expect(computeTeamPlantStage(5).stage).toBe('MONSTERA');
    expect(computeTeamPlantStage(9).stage).toBe('CANOPY');
  });
});
