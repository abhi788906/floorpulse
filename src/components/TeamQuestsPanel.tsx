import React, { useMemo, useState } from 'react';
import { Flame, HeartHandshake, ShieldCheck, Sparkles, ThumbsUp } from 'lucide-react';
import {
  evaluateBurnoutGuard,
  INITIAL_QUESTS,
  type TeamQuest,
} from '../engine/mindmapAndSafety';

export const TeamQuestsPanel: React.FC = () => {
  const [quests, setQuests] = useState<TeamQuest[]>(INITIAL_QUESTS);
  const [weeklyFocusHours, setWeeklyFocusHours] = useState(38);
  const [afterHoursPings, setAfterHoursPings] = useState(1);

  const burnout = useMemo(
    () => evaluateBurnoutGuard(weeklyFocusHours, afterHoursPings),
    [weeklyFocusHours, afterHoursPings],
  );

  const giveKudos = (id: string) => {
    setQuests((prev) =>
      prev.map((q) => (q.id === id ? { ...q, kudosCount: q.kudosCount + 1 } : q)),
    );
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Shared Team Quests & Recognition */}
      <div className="lg:col-span-7 min-w-0 fp-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="font-display font-bold text-lg">Shared Team Quests &amp; Kudos</h2>
          </div>
          <span className="text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
            High output · Zero hustle toxicity
          </span>
        </div>

        <div className="space-y-3">
          {quests.map((q) => (
            <div
              key={q.id}
              className="p-4 rounded-2xl border space-y-2.5"
              style={{ borderColor: 'var(--fp-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span
                    className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--fp-accent-soft)', color: 'var(--fp-cyan)' }}
                  >
                    {q.focusTag}
                  </span>
                  <h3 className="font-display font-bold text-sm mt-1">{q.title}</h3>
                </div>

                <button
                  type="button"
                  onClick={() => giveKudos(q.id)}
                  className="fp-btn px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  <ThumbsUp className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="tabular-nums">{q.kudosCount}</span> Kudos
                </button>
              </div>

              <div className="h-2 rounded-full overflow-hidden bg-slate-800/60">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${q.progressPct}%`,
                    background: 'linear-gradient(90deg, #06b6d4, #6366f1)',
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                <span>Lead: {q.leadName}</span>
                <span className="font-mono tabular-nums font-semibold" style={{ color: 'var(--fp-text)' }}>
                  {q.progressPct}% achieved
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Anti-Burnout Workload Guard */}
      <div className="lg:col-span-5 min-w-0 fp-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-4 w-4 text-emerald-400" />
          <h3 className="font-display font-bold text-base">Anti-Burnout Workload Guard</h3>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-1.5"
          style={{
            background:
              burnout.level === 'PROTECT_REST'
                ? 'rgba(239, 68, 68, 0.12)'
                : burnout.level === 'WATCH'
                  ? 'rgba(245, 158, 11, 0.12)'
                  : 'rgba(16, 185, 129, 0.12)',
            borderColor:
              burnout.level === 'PROTECT_REST'
                ? 'rgba(239, 68, 68, 0.4)'
                : burnout.level === 'WATCH'
                  ? 'rgba(245, 158, 11, 0.4)'
                  : 'rgba(16, 185, 129, 0.4)',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            {burnout.level === 'HEALTHY' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <Flame className="h-4 w-4 text-amber-400" />
            )}
            <span>{burnout.headline}</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
            {burnout.recommendation}
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span style={{ color: 'var(--fp-text-muted)' }}>Weekly Focus Hours</span>
              <span className="font-mono font-semibold tabular-nums">{weeklyFocusHours}h</span>
            </div>
            <input
              type="range"
              min={25}
              max={55}
              value={weeklyFocusHours}
              onChange={(e) => setWeeklyFocusHours(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span style={{ color: 'var(--fp-text-muted)' }}>After-Hours Work Pings</span>
              <span className="font-mono font-semibold tabular-nums">{afterHoursPings}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={afterHoursPings}
              onChange={(e) => setAfterHoursPings(Number(e.target.value))}
              className="w-full accent-indigo-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
