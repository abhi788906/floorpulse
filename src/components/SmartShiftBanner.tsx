import React from 'react';
import { Clock, LogOut, MoonStar, ShieldCheck } from 'lucide-react';
import { formatShortTime } from '../engine/attendanceSession';
import { useFloorPulse } from '../state/FloorPulseStore';

export const SmartShiftBanner: React.FC = () => {
  const {
    shiftSession,
    punchOutShift,
    toggleAutoCheckIn,
    simulateMidnightAutoPunch,
  } = useFloorPulse();

  const isAwaitingLogout = shiftSession.status === 'LEFT_CAMPUS_AWAITING_LOGOUT';
  const isClosed =
    shiftSession.status === 'PUNCHED_OUT_MANUAL' ||
    shiftSession.status === 'AUTO_PUNCHED_OUT_MIDNIGHT';

  return (
    <section
      aria-label="Opt-in auto check-in and midnight smart punch-out"
      className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
      style={{
        background: 'var(--fp-surface)',
        borderColor: isAwaitingLogout ? 'rgba(245, 158, 11, 0.45)' : 'var(--fp-border)',
      }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Clock className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <span>Smart Shift</span>
        </span>

        <span className="font-mono tabular-nums" style={{ color: 'var(--fp-text-muted)' }}>
          In:{' '}
          <strong style={{ color: 'var(--fp-text)' }}>
            {formatShortTime(shiftSession.punchedInAtIso)}
          </strong>
        </span>

        <span className="font-mono tabular-nums" style={{ color: 'var(--fp-text-muted)' }}>
          Last Campus Exit:{' '}
          <strong className={shiftSession.lastCampusExitIso ? 'text-amber-400' : ''}>
            {formatShortTime(shiftSession.lastCampusExitIso)}
          </strong>
        </span>

        <span className="font-mono tabular-nums" style={{ color: 'var(--fp-text-muted)' }}>
          Out:{' '}
          <strong className={isClosed ? 'text-emerald-400' : ''}>
            {formatShortTime(shiftSession.punchedOutAtIso)}
          </strong>
          {shiftSession.status === 'AUTO_PUNCHED_OUT_MIDNIGHT' && (
            <span className="ml-1 text-[10px] text-emerald-400">(Midnight Auto)</span>
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleAutoCheckIn}
          className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-mono whitespace-nowrap"
          style={{
            borderColor: shiftSession.autoCheckInEnabled
              ? 'rgba(16, 185, 129, 0.4)'
              : 'var(--fp-border)',
            color: shiftSession.autoCheckInEnabled ? '#34d399' : 'var(--fp-text-muted)',
          }}
        >
          <ShieldCheck className="h-3 w-3" />
          Auto Check-In: {shiftSession.autoCheckInEnabled ? 'ON' : 'OFF'}
        </button>

        {!isClosed && (
          <button
            type="button"
            onClick={punchOutShift}
            className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap"
            style={{
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          >
            <LogOut className="h-3 w-3 text-cyan-400" />
            Punch Out Now
          </button>
        )}

        {isAwaitingLogout && (
          <button
            type="button"
            onClick={simulateMidnightAutoPunch}
            className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-mono text-amber-400 whitespace-nowrap"
            style={{ borderColor: 'rgba(245, 158, 11, 0.45)' }}
            title="If you forget to punch out before 00:00, auto-logout uses your exact last campus exit time"
          >
            <MoonStar className="h-3 w-3" />
            Test Midnight Auto-Punch
          </button>
        )}
      </div>
    </section>
  );
};
