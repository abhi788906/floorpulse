import { describe, expect, it } from 'vitest';
import {
  computeFocusPulse,
  formatTimerClock,
  getSmartCoachingNudge,
  type DailyWorkdayBreakdown,
} from '../../src/engine/focusCoach';

describe('FloorPulse Privacy-First Focus Coach Engine', () => {
  it('computes bounded Focus Pulse scores (0-100) and penalizes heavy context switching', () => {
    const calmDay: DailyWorkdayBreakdown = {
      deepFocusMinutes: 210,
      meetingsMinutes: 45,
      chatMinutes: 30,
      breakMinutes: 25,
      dailyFocusGoalMinutes: 240,
      contextSwitches: 4,
    };
    const fragmentedDay: DailyWorkdayBreakdown = {
      ...calmDay,
      contextSwitches: 16,
    };

    const calmScore = computeFocusPulse(calmDay);
    const fragScore = computeFocusPulse(fragmentedDay);
    expect(calmScore).toBeGreaterThan(fragScore);
    expect(calmScore).toBeLessThanOrEqual(100);
    expect(fragScore).toBeGreaterThanOrEqual(0);
  });

  it('nudges Safe Commute when daily focus goal is reached and Coffee Break when breaks are skipped', () => {
    const goalHit = getSmartCoachingNudge({
      deepFocusMinutes: 245,
      meetingsMinutes: 60,
      chatMinutes: 30,
      breakMinutes: 25,
      dailyFocusGoalMinutes: 240,
      contextSwitches: 5,
    });
    expect(goalHit.tone).toBe('POSITIVE');
    expect(goalHit.recommendedAction).toBe('SAFE_COMMUTE');

    const noBreaks = getSmartCoachingNudge({
      deepFocusMinutes: 150,
      meetingsMinutes: 40,
      chatMinutes: 20,
      breakMinutes: 5,
      dailyFocusGoalMinutes: 240,
      contextSwitches: 6,
    });
    expect(noBreaks.tone).toBe('PROTECT_REST');
    expect(noBreaks.recommendedAction).toBe('COFFEE_BREAK');
  });

  it('formats countdown clocks cleanly with zero padding', () => {
    expect(formatTimerClock(1500)).toBe('25:00');
    expect(formatTimerClock(65)).toBe('01:05');
    expect(formatTimerClock(-5)).toBe('00:00');
  });
});
