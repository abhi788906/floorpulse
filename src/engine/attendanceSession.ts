export type ShiftPunchStatus =
  | 'NOT_CHECKED_IN'
  | 'IN_OFFICE_ACTIVE'
  | 'LEFT_CAMPUS_AWAITING_LOGOUT'
  | 'PUNCHED_OUT_MANUAL'
  | 'AUTO_PUNCHED_OUT_MIDNIGHT';

export interface AttendanceShiftSession {
  shiftDate: string; // YYYY-MM-DD
  status: ShiftPunchStatus;
  autoCheckInEnabled: boolean;
  punchedInAtIso: string | null;
  lastCampusExitIso: string | null;
  punchedOutAtIso: string | null;
  /** Privacy invariant: attendance stores ONLY timestamps, never GPS coordinates. */
  note: string;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialShiftSession(now: Date = new Date()): AttendanceShiftSession {
  return {
    shiftDate: getLocalDateKey(now),
    status: 'IN_OFFICE_ACTIVE',
    autoCheckInEnabled: true,
    punchedInAtIso: now.toISOString(),
    lastCampusExitIso: null,
    punchedOutAtIso: null,
    note: 'Auto-checked in on campus geofence entry (timestamps only, zero off-campus GPS).',
  };
}

/**
 * Automatically punches the employee in when entering the 180m campus geofence
 * (if opt-in autoCheckInEnabled is true and not already punched in for this shift).
 */
export function recordCampusEntry(
  current: AttendanceShiftSession,
  now: Date = new Date(),
): AttendanceShiftSession {
  if (!current.autoCheckInEnabled) return current;
  const today = getLocalDateKey(now);

  // If already punched in today (e.g., returned from lunch), keep original punchedInAtIso
  if (
    current.shiftDate === today &&
    current.punchedInAtIso &&
    (current.status === 'IN_OFFICE_ACTIVE' || current.status === 'LEFT_CAMPUS_AWAITING_LOGOUT')
  ) {
    return {
      ...current,
      status: 'IN_OFFICE_ACTIVE',
      note: 'Returned inside 180m campus perimeter — shift remains active.',
    };
  }

  return {
    ...current,
    shiftDate: today,
    status: 'IN_OFFICE_ACTIVE',
    punchedInAtIso: now.toISOString(),
    lastCampusExitIso: null,
    punchedOutAtIso: null,
    note: 'Auto-checked in on entering campus geofence.',
  };
}

/**
 * When employee leaves the 180m campus geofence:
 * - Captures ONLY the departure timestamp (lastCampusExitIso), zero coordinates.
 * - Keeps shift open so the employee can decide whether to punch out now or continue WFH.
 */
export function recordCampusExit(
  current: AttendanceShiftSession,
  now: Date = new Date(),
): AttendanceShiftSession {
  if (!current.punchedInAtIso || current.punchedOutAtIso) {
    return current;
  }
  return {
    ...current,
    status: 'LEFT_CAMPUS_AWAITING_LOGOUT',
    lastCampusExitIso: now.toISOString(),
    note: 'Left campus — departure timestamp saved. Punch out anytime, or auto-logout at midnight uses this timestamp.',
  };
}

/**
 * Employee manually punches out at the exact time they choose.
 */
export function manualPunchOut(
  current: AttendanceShiftSession,
  now: Date = new Date(),
): AttendanceShiftSession {
  return {
    ...current,
    status: 'PUNCHED_OUT_MANUAL',
    punchedOutAtIso: now.toISOString(),
    note: 'Manually punched out by employee.',
  };
}

/**
 * Midnight Auto-Reconciliation:
 * If the date has rolled past shiftDate (after 00:00) and the employee forgot to punch out,
 * automatically closes the shift using their exact `lastCampusExitIso` timestamp
 * (falling back to end-of-shift-day only if they never left campus).
 */
export function reconcileMidnightPunchOut(
  current: AttendanceShiftSession,
  now: Date = new Date(),
  forceMidnightDemo = false,
): AttendanceShiftSession {
  if (!current.punchedInAtIso || current.punchedOutAtIso) {
    return current;
  }
  const today = getLocalDateKey(now);
  const crossedMidnight = forceMidnightDemo || today > current.shiftDate;
  if (!crossedMidnight) {
    return current;
  }

  const effectiveLogoutIso = current.lastCampusExitIso ?? now.toISOString();
  return {
    ...current,
    status: 'AUTO_PUNCHED_OUT_MIDNIGHT',
    punchedOutAtIso: effectiveLogoutIso,
    note: current.lastCampusExitIso
      ? 'Auto-punched out after midnight using your exact last campus exit timestamp.'
      : 'Auto-punched out after midnight.',
  };
}

export function formatShortTime(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}
