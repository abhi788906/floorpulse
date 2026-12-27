import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  computeFocusPulse,
  formatTimerClock,
  getSmartCoachingNudge,
  INITIAL_WORKDAY_BREAKDOWN,
  type DailyWorkdayBreakdown,
  type FocusPresetMinutes,
} from '../engine/focusCoach';
import { useFloorPulse } from '../state/FloorPulseStore';

const PRESETS: FocusPresetMinutes[] = [25, 45, 60];

export const FocusCoachPanel: React.FC = () => {
  const { updateSelfPresence, setActiveTab } = useFloorPulse();

  const [breakdown, setBreakdown] = useState<DailyWorkdayBreakdown>(INITIAL_WORKDAY_BREAKDOWN);
  const [preset, setPreset] = useState<FocusPresetMinutes>(45);
  const [secondsLeft, setSecondsLeft] = useState<number>(45 * 60);
  const [running, setRunning] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setShieldActive(false);
          setBreakdown((b) => ({ ...b, deepFocusMinutes: b.deepFocusMinutes + preset }));
          updateSelfPresence('OPEN', 'Completed Focus Session — available');
          setNotice(`Logged ${preset}m of Deep Focus to your private daily goal.`);
          return preset * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, preset, updateSelfPresence]);

  const pulse = useMemo(() => computeFocusPulse(breakdown), [breakdown]);
  const nudge = useMemo(() => getSmartCoachingNudge(breakdown), [breakdown]);

  const totalTracked = Math.max(
    1,
    breakdown.deepFocusMinutes +
      breakdown.meetingsMinutes +
      breakdown.chatMinutes +
      breakdown.breakMinutes,
  );
  const goalPct = Math.min(
    100,
    Math.round((breakdown.deepFocusMinutes / Math.max(30, breakdown.dailyFocusGoalMinutes)) * 100),
  );

  const handleStartSession = (mins: FocusPresetMinutes = preset) => {
    setPreset(mins);
    if (!running) {
      setSecondsLeft(mins * 60);
    }
    setRunning(true);
    setShieldActive(true);
    updateSelfPresence('DEEP_FOCUS', `In ${mins}m Focus Session — Async Only`);
    setNotice(`Distraction Shield active — your Floor Map aura is set to Deep Focus.`);
  };

  const handlePauseOrResume = () => {
    if (running) {
      setRunning(false);
    } else {
      setRunning(true);
      setShieldActive(true);
      updateSelfPresence('DEEP_FOCUS', `In ${preset}m Focus Session — Async Only`);
    }
  };

  const handleFinishEarly = () => {
    const elapsedMin = Math.max(5, Math.round((preset * 60 - secondsLeft) / 60));
    setRunning(false);
    setShieldActive(false);
    setSecondsLeft(preset * 60);
    setBreakdown((b) => ({ ...b, deepFocusMinutes: b.deepFocusMinutes + elapsedMin }));
    updateSelfPresence('OPEN', 'Wrapped Focus Session — open for quick sync');
    setNotice(`Logged ${elapsedMin}m to your private Focus Goal & restored Open aura.`);
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), ...breakdown, pulse }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floorpulse-private-focus-log.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported your private focus summary JSON.');
  };

  const handleWipeHistory = () => {
    setRunning(false);
    setShieldActive(false);
    setSecondsLeft(preset * 60);
    setBreakdown({
      deepFocusMinutes: 0,
      meetingsMinutes: 0,
      chatMinutes: 0,
      breakMinutes: 0,
      dailyFocusGoalMinutes: 240,
      contextSwitches: 0,
    });
    setNotice('Wiped all personal focus counters from this session.');
  };

  const handleNudgeAction = () => {
    if (nudge.recommendedAction === 'SAFE_COMMUTE') {
      setActiveTab('commute');
    } else if (nudge.recommendedAction === 'COFFEE_BREAK') {
      setActiveTab('map');
    } else {
      handleStartSession(45);
    }
  };

  return (
    <section
      aria-label="Personal Focus Coach and Distraction Shield"
      className="grid lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left: Live Focus Session Timer + Distraction Shield */}
      <div className="lg:col-span-5 fp-card p-5 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display font-bold text-base">Focus Session &amp; Shield</h2>
          </div>
          <span
            className="text-[11px] font-mono inline-flex items-center gap-1"
            style={{ color: shieldActive ? '#34d399' : 'var(--fp-text-muted)' }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {shieldActive ? 'Shield Active' : 'Private · Opt-In'}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <div className="font-mono font-bold text-4xl sm:text-5xl tabular-nums tracking-tight">
            {formatTimerClock(secondsLeft)}
          </div>
          <div className="flex items-center gap-1.5">
            {PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                disabled={running}
                onClick={() => {
                  setPreset(m);
                  setSecondsLeft(m * 60);
                }}
                className="fp-btn px-2.5 py-1 rounded-md text-xs font-mono border"
                style={{
                  background: preset === m ? 'var(--fp-accent-soft)' : 'transparent',
                  borderColor: preset === m ? 'var(--fp-cyan)' : 'var(--fp-border)',
                  color: preset === m ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                }}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!running && !shieldActive ? (
            <button
              type="button"
              onClick={() => handleStartSession(preset)}
              className="fp-btn fp-pill-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5" />
              Start {preset}m Deep Focus
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePauseOrResume}
                className="fp-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border"
                style={{
                  background: 'var(--fp-surface)',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={handleFinishEarly}
                className="fp-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border text-emerald-400"
                style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Finish &amp; Log
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setShieldActive(false);
                  setSecondsLeft(preset * 60);
                  updateSelfPresence('OPEN', 'Available on campus');
                }}
                aria-label="Reset focus timer"
                className="fp-btn p-2 rounded-lg border"
                style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>

        {notice && (
          <p className="text-xs font-mono text-cyan-400 pt-1">{notice}</p>
        )}

        <div
          className="pt-3 border-t flex items-center gap-1.5 text-[11px]"
          style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Zero keystrokes. Zero screenshots. Your Focus Pulse is strictly private to you.
          </span>
        </div>
      </div>

      {/* Right: Daily Focus Goal, Workday Balance & Smart Coach Nudge */}
      <div className="lg:col-span-7 fp-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base">
              Personal Focus Pulse &amp; Daily Goal
            </h2>
            <p className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
              Self-owned workday balance — never visible to managers
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="font-display font-bold text-2xl tabular-nums text-cyan-400">
                {pulse}
                <span className="text-xs font-mono opacity-60">/100</span>
              </div>
              <div className="text-[10px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                Focus Pulse
              </div>
            </div>
          </div>
        </div>

        {/* Daily Focus Goal Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--fp-text-muted)' }}>
              Deep Focus Goal ({Math.round(breakdown.dailyFocusGoalMinutes / 60)}h target)
            </span>
            <span className="font-mono tabular-nums font-semibold">
              {breakdown.deepFocusMinutes}m / {breakdown.dailyFocusGoalMinutes}m ({goalPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden bg-slate-800/70">
            <div
              className="h-full rounded-full"
              style={{
                width: `${goalPct}%`,
                background: 'linear-gradient(90deg, #06b6d4, #10b981)',
                transition: 'width 200ms var(--fp-ease)',
              }}
            />
          </div>
        </div>

        {/* 4-Category Stacked Workday Balance Bar */}
        <div className="space-y-2">
          <div className="h-2.5 rounded-full overflow-hidden flex bg-slate-800/70">
            <div
              style={{
                width: `${(breakdown.deepFocusMinutes / totalTracked) * 100}%`,
                background: '#22d3ee',
              }}
              title={`Deep Focus: ${breakdown.deepFocusMinutes}m`}
            />
            <div
              style={{
                width: `${(breakdown.meetingsMinutes / totalTracked) * 100}%`,
                background: '#818cf8',
              }}
              title={`Meetings: ${breakdown.meetingsMinutes}m`}
            />
            <div
              style={{
                width: `${(breakdown.chatMinutes / totalTracked) * 100}%`,
                background: '#f59e0b',
              }}
              title={`Chat: ${breakdown.chatMinutes}m`}
            />
            <div
              style={{
                width: `${(breakdown.breakMinutes / totalTracked) * 100}%`,
                background: '#10b981',
              }}
              title={`Breaks: ${breakdown.breakMinutes}m`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums" style={{ color: 'var(--fp-text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400" /> Focus {breakdown.deepFocusMinutes}m
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-indigo-400" /> Meetings {breakdown.meetingsMinutes}m
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> Chat {breakdown.chatMinutes}m
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Breaks {breakdown.breakMinutes}m
            </span>
          </div>
        </div>

        {/* Smart Coach Nudge + User Data Ownership Controls */}
        <div
          className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: 'var(--fp-border)',
            background: 'rgba(34, 211, 238, 0.05)',
          }}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">{nudge.headline}</p>
          </div>
          <button
            type="button"
            onClick={handleNudgeAction}
            className="fp-btn px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-cyan)',
            }}
          >
            {nudge.actionLabel}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
          <span className="font-mono text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
            Context switches today: <strong style={{ color: 'var(--fp-text)' }}>{breakdown.contextSwitches}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium"
              style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
            >
              <Download className="h-3 w-3" /> Export JSON
            </button>
            <button
              type="button"
              onClick={handleWipeHistory}
              className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium text-rose-400"
              style={{ borderColor: 'rgba(244, 63, 94, 0.35)' }}
            >
              <Trash2 className="h-3 w-3" /> Wipe Log
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
