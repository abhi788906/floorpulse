import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Circle, Download, GitBranch, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  calculatePromotionReadiness,
  type KpiBranchId,
  type PromotionMilestone,
} from '../engine/mindmapAndSafety';
import { PRESET_COLEARN_TOPICS } from '../engine/kpiMatcher';
import { useFloorPulse } from '../state/FloorPulseStore';

const BRANCH_LAYOUT: Record<
  KpiBranchId,
  { label: string; x: number; y: number; color: string }
> = {
  architecture: { label: 'Architecture', x: 118, y: 66, color: '#22d3ee' },
  devsecops: { label: 'DevSecOps', x: 462, y: 66, color: '#6366f1' },
  mentorship: { label: 'Mentorship', x: 118, y: 254, color: '#f59e0b' },
  efficiency: { label: 'Efficiency', x: 462, y: 254, color: '#10b981' },
};

export const PromotionMindmap: React.FC = () => {
  const {
    theme,
    milestones,
    setMilestones,
    myCoLearnTopics,
    toggleMyCoLearnTopic,
    blindKpiMatches,
    toggleCoLearnOptIn,
    setActiveTab,
  } = useFloorPulse();
  const [selectedBranch, setSelectedBranch] = useState<KpiBranchId | 'all'>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newBranch, setNewBranch] = useState<KpiBranchId>('efficiency');
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const readinessPct = useMemo(() => calculatePromotionReadiness(milestones), [milestones]);

  const branchScores = useMemo(() => {
    const map: Record<KpiBranchId, number> = {
      architecture: 0,
      devsecops: 0,
      mentorship: 0,
      efficiency: 0,
    };
    (['architecture', 'devsecops', 'mentorship', 'efficiency'] as KpiBranchId[]).forEach((id) => {
      const items = milestones.filter((m) => m.branchId === id);
      map[id] = calculatePromotionReadiness(items);
    });
    return map;
  }, [milestones]);

  const toggleMilestone = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m)),
    );
    flashSaved('Progress saved & persisted across refresh');
  };

  const deleteMilestone = (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    flashSaved('Milestone removed');
  };

  const handleAssignKpi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: PromotionMilestone = {
      id: `ms-${Date.now()}`,
      branchId: newBranch,
      branchLabel: BRANCH_LAYOUT[newBranch].label,
      title: newTitle.trim(),
      weight: 10,
      completed: false,
      assignedBy: 'Self-Tracked (Employee-Owned)',
    };
    setMilestones((prev) => [...prev, item]);
    setNewTitle('');
    flashSaved('Personal milestone added & saved');
  };

  const handleAddCustomCoLearnGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customGoalInput.trim().slice(0, 60);
    if (!label) return;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const customTopic = {
      id: `custom-${slug || Date.now()}`,
      label,
      canonicalKey: label.toLowerCase(),
    };
    if (!myCoLearnTopics.some((t) => t.id === customTopic.id)) {
      toggleMyCoLearnTopic(customTopic);
    }
    setCustomGoalInput('');
    flashSaved(`Added "${label}" to private PBKDF2-SHA-256 matcher`);
  };

  const handleExportMindmap = () => {
    const lines = [
      `# FloorPulse Career Growth Map (Employee-Owned Export)`,
      `Generated: ${new Date().toISOString()}`,
      `Overall Milestone Progress: ${readinessPct}%`,
      '',
      ...milestones.map(
        (m) => `- [${m.completed ? 'x' : ' '}] (${m.branchLabel}, weight ${m.weight}) ${m.title}`,
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floorpulse-career-growth-map.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleMilestones =
    selectedBranch === 'all'
      ? milestones
      : milestones.filter((m) => m.branchId === selectedBranch);

  const isDark = theme === 'dark';

  return (
    <div className="space-y-6">
      {/* Private Co-Learn Goal Selector (Feeds Zero-Disclosure PBKDF2-SHA-256 Matcher) */}
      <div className="fp-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
              <span>Private Co-Learn Goals</span>
              <span className="font-mono text-[11px] font-normal" style={{ color: 'var(--fp-text-muted)' }}>
                (PBKDF2-SHA-256 blind-matched · never exposed raw)
              </span>
              {savedNotice && (
                <span className="text-[11px] font-mono text-emerald-400">· {savedNotice}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {PRESET_COLEARN_TOPICS.map((topic) => {
                const active = myCoLearnTopics.some((t) => t.id === topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      toggleMyCoLearnTopic(topic);
                      flashSaved(active ? `Removed ${topic.label}` : `Tracking ${topic.label}`);
                    }}
                    className="fp-btn px-2.5 py-1 rounded-lg border text-xs font-medium"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                      color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                    }}
                  >
                    {active ? '✓ ' : '+ '}
                    {topic.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className="fp-btn px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-cyan)',
            }}
          >
            Check Map Matches &rarr;
          </button>
        </div>

        {/* Custom Co-Learn Goal Input + Live Blind Match Opt-In Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--fp-border)' }}>
          <form onSubmit={handleAddCustomCoLearnGoal} className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="text"
              value={customGoalInput}
              onChange={(e) => setCustomGoalInput(e.target.value)}
              placeholder="Add custom goal (e.g., CKA Kubernetes, Rust)..."
              aria-label="Add custom private co-learning goal"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
            <button
              type="submit"
              className="fp-btn px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0"
              style={{ borderColor: 'var(--fp-cyan)', color: 'var(--fp-cyan)' }}
            >
              + Track Goal
            </button>
          </form>

          {blindKpiMatches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                {blindKpiMatches[0].anonymousMatchCount} peer match(es) on {blindKpiMatches[0].topicLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  toggleCoLearnOptIn(blindKpiMatches[0].topicId);
                  flashSaved(
                    blindKpiMatches[0].isUserOptedIn
                      ? 'Opted out of co-learn reveal'
                      : 'Opted in — synced PBKDF2 digest to Postgres 17',
                  );
                }}
                className="fp-btn px-2.5 py-1 rounded-lg border text-[11px] font-semibold"
                style={{
                  background: blindKpiMatches[0].isUserOptedIn ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                  borderColor: blindKpiMatches[0].isUserOptedIn ? 'rgba(16, 185, 129, 0.45)' : 'rgba(245, 158, 11, 0.45)',
                  color: blindKpiMatches[0].isUserOptedIn ? '#34d399' : '#fbbf24',
                }}
              >
                {blindKpiMatches[0].isUserOptedIn ? '✓ Opted In (Mutual Reveal)' : 'Opt In to Collaborate'}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Luminous Interactive SVG Promotion Mindmap */}
      <div className="lg:col-span-7 min-w-0 fp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
            <h2 className="font-display font-bold text-lg">Interactive Promotion Mindmap</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportMindmap}
              className="fp-btn inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border"
              style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
              title="Export your personal milestones as Markdown (employee-initiated only)"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              Export .md
            </button>
            <span
              className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full"
              style={{ background: 'var(--fp-accent-soft)', color: 'var(--fp-cyan)' }}
            >
              <Award className="h-3.5 w-3.5" />
              Milestone Progress: <strong className="tabular-nums">{readinessPct}%</strong>
            </span>
          </div>
        </div>

        <div
          className="rounded-2xl border overflow-hidden"
          style={{
            borderColor: 'var(--fp-border)',
            background: isDark
              ? 'radial-gradient(circle at 50% 50%, rgba(6,182,212,0.14), #050814 72%)'
              : '#f8fafc',
          }}
        >
          <svg
            viewBox="0 0 580 320"
            className="w-full h-auto block"
            role="img"
            aria-label="Interactive career promotion KPI mindmap"
          >
            {/* Glowing Bezier connectors from central hub to each KPI branch */}
            {(['architecture', 'devsecops', 'mentorship', 'efficiency'] as KpiBranchId[]).map(
              (id) => {
                const b = BRANCH_LAYOUT[id];
                const pct = branchScores[id];
                const active = selectedBranch === id || selectedBranch === 'all';
                return (
                  <g key={`edge-${id}`} opacity={active ? 1 : 0.3}>
                    <path
                      d={`M 290 160 Q 290 ${b.y} ${b.x} ${b.y}`}
                      fill="none"
                      stroke={b.color}
                      strokeWidth={pct === 100 ? '3' : '2'}
                      strokeOpacity={pct === 100 ? '0.9' : '0.45'}
                      className={pct > 0 ? 'fp-ribbon-anim' : ''}
                    />
                  </g>
                );
              },
            )}

            {/* Central Readiness Hub */}
            <g onClick={() => setSelectedBranch('all')} className="cursor-pointer">
              <circle
                cx="290"
                cy="160"
                r="52"
                fill={isDark ? '#0b1022' : '#ffffff'}
                stroke="#22d3ee"
                strokeWidth="2.5"
              />
              <circle
                cx="290"
                cy="160"
                r="60"
                fill="none"
                stroke="rgba(99, 102, 241, 0.35)"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
              <text
                x="290"
                y="156"
                textAnchor="middle"
                fill={isDark ? '#ffffff' : '#090d16'}
                fontSize="20"
                fontWeight="800"
                fontFamily="Outfit, sans-serif"
              >
                {readinessPct}%
              </text>
              <text
                x="290"
                y="174"
                textAnchor="middle"
                fill={isDark ? '#94a3b8' : '#475569'}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                NEXT LEVEL
              </text>
            </g>

            {/* 4 Interactive KPI Branch Nodes */}
            {(['architecture', 'devsecops', 'mentorship', 'efficiency'] as KpiBranchId[]).map(
              (id) => {
                const b = BRANCH_LAYOUT[id];
                const pct = branchScores[id];
                const selected = selectedBranch === id;
                return (
                  <g
                    key={id}
                    onClick={() => setSelectedBranch((curr) => (curr === id ? 'all' : id))}
                    className="cursor-pointer"
                  >
                    <rect
                      x={b.x - 86}
                      y={b.y - 30}
                      width="172"
                      height="60"
                      rx="14"
                      fill={isDark ? 'rgba(11, 16, 34, 0.94)' : '#ffffff'}
                      stroke={b.color}
                      strokeWidth={selected ? '2.4' : '1.4'}
                    />
                    <text
                      x={b.x}
                      y={b.y - 5}
                      textAnchor="middle"
                      fill={isDark ? '#ffffff' : '#090d16'}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="Outfit, sans-serif"
                    >
                      {b.label}
                    </text>
                    <text
                      x={b.x}
                      y={b.y + 14}
                      textAnchor="middle"
                      fill={b.color}
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pct}% complete
                    </text>
                  </g>
                );
              },
            )}
          </svg>
        </div>

        <p className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
          Click any branch node on the mindmap to filter milestones, or check off completed KPIs on
          the right to watch your promotion readiness update live.
        </p>
      </div>

      {/* Right: Interactive KPI Checklist + Manager Goal Assignment */}
      <div className="lg:col-span-5 min-w-0 fp-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base">
            {selectedBranch === 'all'
              ? 'All Promotion Milestones'
              : `${BRANCH_LAYOUT[selectedBranch].label} Milestones`}
          </h3>
          {selectedBranch !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedBranch('all')}
              className="text-xs font-semibold"
              style={{ color: 'var(--fp-cyan)' }}
            >
              Show all
            </button>
          )}
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {visibleMilestones.map((ms) => (
            <div
              key={ms.id}
              className="p-3 rounded-xl border flex items-start gap-2.5"
              style={{
                background: ms.completed
                  ? 'rgba(16, 185, 129, 0.08)'
                  : isDark
                    ? 'rgba(5, 8, 20, 0.55)'
                    : '#f8fafc',
                borderColor: ms.completed ? 'rgba(16, 185, 129, 0.35)' : 'var(--fp-border)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleMilestone(ms.id)}
                className="fp-btn flex-1 text-left flex items-start gap-3 min-w-0"
              >
                {ms.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--fp-text-muted)' }} />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-semibold ${ms.completed ? 'line-through opacity-80' : ''}`}
                  >
                    {ms.title}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--fp-text-muted)' }}>
                    {ms.branchLabel} &middot; Weight +{ms.weight}% &middot; {ms.assignedBy}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => deleteMilestone(ms.id)}
                aria-label={`Remove milestone ${ms.title}`}
                className="p-1 rounded-md opacity-60 hover:opacity-100 hover:text-rose-400 shrink-0"
                style={{ color: 'var(--fp-text-muted)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Employee-Owned Personal Growth Milestone Form */}
        <form onSubmit={handleAssignKpi} className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--fp-border)' }}>
          <div className="text-xs font-semibold">Add Personal Growth Milestone (Employee-Owned)</div>
          <div className="flex gap-2">
            <select
              aria-label="KPI branch"
              value={newBranch}
              onChange={(e) => setNewBranch(e.target.value as KpiBranchId)}
              className="px-2.5 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            >
              <option value="architecture">Architecture</option>
              <option value="devsecops">DevSecOps</option>
              <option value="mentorship">Mentorship</option>
              <option value="efficiency">Efficiency</option>
            </select>

            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add measurable milestone..."
              aria-label="New KPI milestone title"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />

            <button
              type="submit"
              aria-label="Add KPI milestone"
              className="fp-btn fp-pill-cta px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </form>
      </div>
    </div>
    </div>
  );
};
