import { describe, expect, it } from 'vitest';
import {
  createInitialShiftSession,
  manualPunchOut,
  reconcileMidnightPunchOut,
  recordCampusEntry,
  recordCampusExit,
} from '../../src/engine/attendanceSession';

describe('FloorPulse Opt-In Auto Check-In & Midnight Smart Punch-Out', () => {
  it('auto-checks in on campus entry and preserves original punch-in if employee returns from lunch', () => {
    const morning = new Date('2026-12-27T09:15:00.000Z');
    const lunchOut = new Date('2026-12-27T13:00:00.000Z');
    const lunchBack = new Date('2026-12-27T13:45:00.000Z');

    const initial = createInitialShiftSession(morning);
    expect(initial.autoCheckInEnabled).toBe(false);
    expect(initial.status).toBe('NOT_CHECKED_IN');

    const optedIn = recordCampusEntry({ ...initial, autoCheckInEnabled: true }, morning);
    const leftForLunch = recordCampusExit(optedIn, lunchOut);
    expect(leftForLunch.status).toBe('LEFT_CAMPUS_AWAITING_LOGOUT');
    expect(leftForLunch.lastCampusExitIso).toBe(lunchOut.toISOString());
    expect(leftForLunch.punchedOutAtIso).toBeNull();

    const returned = recordCampusEntry(leftForLunch, lunchBack);
    expect(returned.status).toBe('IN_OFFICE_ACTIVE');
    expect(returned.punchedInAtIso).toBe(morning.toISOString());
  });

  it('lets the employee manually punch out whenever they choose after leaving office', () => {
    const morning = new Date('2026-12-27T09:00:00.000Z');
    const leftOffice = new Date('2026-12-27T18:10:00.000Z');
    const wfhDone = new Date('2026-12-27T19:30:00.000Z');

    const optedIn = recordCampusEntry(
      { ...createInitialShiftSession(morning), autoCheckInEnabled: true },
      morning,
    );
    const left = recordCampusExit(optedIn, leftOffice);
    const done = manualPunchOut(left, wfhDone);

    expect(done.status).toBe('PUNCHED_OUT_MANUAL');
    expect(done.punchedOutAtIso).toBe(wfhDone.toISOString());
  });

  it('auto-punches out after midnight using the EXACT lastCampusExitIso timestamp if employee forgot', () => {
    const morning = new Date(2026, 11, 27, 9, 30, 0);
    const leftOffice = new Date(2026, 11, 27, 18, 42, 0);
    const stillEveningTime = new Date(2026, 11, 27, 22, 0, 0);
    const afterMidnight = new Date(2026, 11, 28, 0, 5, 0);

    const optedIn = recordCampusEntry(
      { ...createInitialShiftSession(morning), autoCheckInEnabled: true },
      morning,
    );
    const left = recordCampusExit(optedIn, leftOffice);
    // Before midnight: does NOT auto-logout
    const stillEvening = reconcileMidnightPunchOut(left, stillEveningTime);
    expect(stillEvening.punchedOutAtIso).toBeNull();

    // After midnight: auto-punches out using 18:42 (exact last campus exit timestamp!)
    const reconciled = reconcileMidnightPunchOut(left, afterMidnight);
    expect(reconciled.status).toBe('AUTO_PUNCHED_OUT_MIDNIGHT');
    expect(reconciled.punchedOutAtIso).toBe(leftOffice.toISOString());
  });
});
