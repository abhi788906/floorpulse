import React, { useMemo, useState } from 'react';
import { Flame, HeartHandshake, Plus, ShieldCheck, Sparkles, ThumbsUp, Users } from 'lucide-react';
import {
  createTeamQuest,
  evaluateBurnoutGuard,
  TEAM_BURNOUT_SNAPSHOT,
  toggleQuestKudos,
} from '../engine/mindmapAndSafety';
import { useFloorPulse } from '../state/FloorPulseStore';

export const TeamQuestsPanel: React.FC = () => {
  const { theme, session, activePersona, setActivePersona, quests, setQuests } = useFloorPulse();
  const [weeklyFocusHours, setWeeklyFocusHours] = useState(38);
  const [afterHoursPings, setAfterHoursPings] = useState(1);
  const [newQuestTitle, setNewQuestTitle] = useState('');
  const [newQuestTag, setNewQuestTag] = useState('Sprint Goal');

  const burnout = useMemo(
    () => evaluateBurnoutGuard(weeklyFocusHours, afterHoursPings),
    [weeklyFocusHours, afterHoursPings],
  );

  const giveKudos = (id: string) => {
    setQuests((prev) => toggleQuestKudos(prev, id, session.userName));
  };

  const handlePublishQuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestTitle.trim()) return;
    setQuests((prev) => [createTeamQuest(newQuestTitle, newQuestTag, session.userName), ...prev]);
    setNewQuestTitle('');
  };

  const isDark = theme === 'dark';

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Shared Team Quests & Recognition */}
      <div className="lg:col-span-7 min-w-0 fp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="font-display font-bold text-lg">Shared Team Quests &amp; Kudos</h2>
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border text-[11px]" style={{ borderColor: 'var(--fp-border)' }}>
            {(['EMPLOYEE', 'TEAM_LEAD'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setActivePersona(role)}
                className="fp-btn px-2.5 py-1 rounded-md font-semibold"
                style={{
                  background: activePersona === role ? 'var(--fp-accent-soft)' : 'transparent',
                  color: activePersona === role ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                }}
              >
                {role === 'EMPLOYEE' ? 'Employee View' : 'Team Lead View'}
              </button>
            ))}
          </div>
        </div>

        {/* Team Lead Quest Publisher */}
        {activePersona === 'TEAM_LEAD' && (
          <form
            onSubmit={handlePublishQuest}
            className="p-3.5 rounded-xl border flex flex-wrap sm:flex-nowrap gap-2"
            style={{
              background: isDark ? 'rgba(5, 8, 20, 0.7)' : '#f8fafc',
              borderColor: 'rgba(34, 211, 238, 0.35)',
            }}
          >
            <input
              type="text"
              required
              value={newQuestTitle}
              onChange={(e) => setNewQuestTitle(e.target.value)}
              placeholder="Publish a new team quest (e.g., Cut CI time under 20s)..."
              aria-label="New team quest title"
              className="flex-1 min-w-[180px] px-3 py-2 rounded-lg text-xs border outline-none"
              style={{
                background: isDark ? '#0b1022' : '#ffffff',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
            <input
              type="text"
              value={newQuestTag}
              onChange={(e) => setNewQuestTag(e.target.value)}
              placeholder="Tag"
              aria-label="Quest tag"
              className="w-28 px-2.5 py-2 rounded-lg text-xs border outline-none font-mono"
              style={{
                background: isDark ? '#0b1022' : '#ffffff',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
            <button
              type="submit"
              className="fp-btn fp-pill-cta px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Publish
            </button>
          </form>
        )}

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

                {(() => {
                  const given = (q.kudosBy ?? []).includes(session.userName);
                  return (
                    <button
                      type="button"
                      onClick={() => giveKudos(q.id)}
                      className="fp-btn px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
                      style={{
                        background: given ? 'var(--fp-accent-soft)' : 'transparent',
                        borderColor: given ? 'var(--fp-cyan)' : 'var(--fp-border)',
                        color: given ? 'var(--fp-cyan)' : 'var(--fp-text)',
                      }}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 text-cyan-400" />
                      <span className="tabular-nums">{q.kudosCount}</span>{' '}
                      {given ? 'Kudos ✓' : 'Kudos'}
                    </button>
                  );
                })()}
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

        {/* Team Lead Aggregated Burnout Snapshot (Strictly Zero Individual Tracking!) */}
        {activePersona === 'TEAM_LEAD' && (
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--fp-border)' }}>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-cyan-400" />
                Aggregated Pod Wellness
              </span>
              <span className="text-[10px] font-mono text-emerald-400">Zero Individual Spying</span>
            </div>
            <div className="space-y-1.5">
              {TEAM_BURNOUT_SNAPSHOT.map((pod) => (
                <div
                  key={pod.podName}
                  className="p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  <div>
                    <div className="font-semibold">{pod.podName}</div>
                    <div className="text-[10px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                      Avg {pod.avgFocusHours}h/wk &middot; {pod.afterHoursPings} off-hours pings
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background:
                        pod.level === 'HEALTHY'
                          ? 'rgba(16, 185, 129, 0.15)'
                          : 'rgba(245, 158, 11, 0.16)',
                      color: pod.level === 'HEALTHY' ? '#34d399' : '#fbbf24',
                    }}
                  >
                    {pod.level}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
