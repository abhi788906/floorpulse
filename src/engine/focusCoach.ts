export type FocusPresetMinutes = 25 | 45 | 60;

export interface DailyWorkdayBreakdown {
  deepFocusMinutes: number;
  meetingsMinutes: number;
  chatMinutes: number;
  breakMinutes: number;
  dailyFocusGoalMinutes: number;
  contextSwitches: number;
}

export interface FocusCoachingNudge {
  tone: 'POSITIVE' | 'COACH' | 'PROTECT_REST';
  headline: string;
  actionLabel: string;
  recommendedAction: 'START_FOCUS' | 'COFFEE_BREAK' | 'SAFE_COMMUTE';
}

export const INITIAL_WORKDAY_BREAKDOWN: DailyWorkdayBreakdown = {
  deepFocusMinutes: 145,
  meetingsMinutes: 75,
  chatMinutes: 42,
  breakMinutes: 20,
  dailyFocusGoalMinutes: 240, // 4h focused work target
  contextSwitches: 9,
};

/**
 * Computes an employee-private Focus Pulse score (0-100) from daily workday balance.
 * Strictly client-side / owner-private: zero keystrokes, zero screenshots, never shared with managers.
 */
export function computeFocusPulse(b: DailyWorkdayBreakdown): number {
  const totalWork = b.deepFocusMinutes + b.meetingsMinutes + b.chatMinutes;
  if (totalWork <= 0) return 0;

  const focusRatio = b.deepFocusMinutes / totalWork; // 0..1
  const goalRatio = Math.min(1, b.deepFocusMinutes / Math.max(30, b.dailyFocusGoalMinutes));
  const switchPenalty = Math.min(20, Math.max(0, b.contextSwitches - 6) * 2.5);
  const raw = Math.round(focusRatio * 55 + goalRatio * 45 - switchPenalty);
  return Math.max(0, Math.min(100, raw));
}

/**
 * Generates an actionable, anti-burnout coaching nudge based on daily focus & breaks.
 */
export function getSmartCoachingNudge(b: DailyWorkdayBreakdown): FocusCoachingNudge {
  if (b.deepFocusMinutes >= b.dailyFocusGoalMinutes) {
    return {
      tone: 'POSITIVE',
      headline: 'Daily Focus Goal achieved! Protect your evening — wrap up and check Safe Commute.',
      actionLabel: 'Open Safe Commute',
      recommendedAction: 'SAFE_COMMUTE',
    };
  }

  if (b.deepFocusMinutes >= 120 && b.breakMinutes < 15) {
    return {
      tone: 'PROTECT_REST',
      headline: 'Over 2 hours of deep work with minimal breaks — take a 10-min coffee walk on campus.',
      actionLabel: 'Drop Coffee Beacon',
      recommendedAction: 'COFFEE_BREAK',
    };
  }

  if (b.contextSwitches >= 12 || b.meetingsMinutes > b.deepFocusMinutes) {
    return {
      tone: 'COACH',
      headline: 'High meeting & context-switch load — lock a 45m Focus Session with Distraction Shield.',
      actionLabel: 'Start 45m Focus',
      recommendedAction: 'START_FOCUS',
    };
  }

  const remaining = Math.max(0, b.dailyFocusGoalMinutes - b.deepFocusMinutes);
  return {
    tone: 'COACH',
    headline: `${remaining} min left to hit your daily focus goal. Start a distraction-free block to finish strong.`,
    actionLabel: 'Start 25m Sprint',
    recommendedAction: 'START_FOCUS',
  };
}

export function formatTimerClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
