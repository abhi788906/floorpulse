import React, { useMemo, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Coffee,
  Compass,
  Cookie,
  Footprints,
  MapPin,
  Navigation,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  buildOfficeGrid,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_COLLEAGUES,
  OFFICE_ROOMS,
  type ColleaguePin,
  type GridPoint,
} from '../data/officeFloorplan';
import { findShortestPath, isWalkable } from '../engine/pathfinding';
import type { PresenceStatus } from '../services/amplifyClient';
import { useFloorPulse } from '../state/FloorPulseStore';

const TILE_PX = 36;
const SVG_W = GRID_COLS * TILE_PX;
const SVG_H = GRID_ROWS * TILE_PX;

const STATUS_META: Record<
  PresenceStatus,
  { label: string; color: string; bg: string; ring: string }
> = {
  OPEN: {
    label: 'Open to Chat',
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.14)',
    ring: '#22d3ee',
  },
  DEEP_FOCUS: {
    label: 'Deep Focus',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    ring: '#ef4444',
  },
  COFFEE: {
    label: 'Coffee Gupshup',
    color: '#818cf8',
    bg: 'rgba(99, 102, 241, 0.16)',
    ring: '#818cf8',
  },
  TREATS: {
    label: 'Pantry Sweets',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    ring: '#f59e0b',
  },
  CARPOOL: {
    label: 'Carpool Ready',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.16)',
    ring: '#10b981',
  },
  OFF_CAMPUS: {
    label: 'Off Campus',
    color: '#64748b',
    bg: 'rgba(100, 116, 139, 0.14)',
    ring: '#64748b',
  },
};

const FILTER_OPTIONS: Array<{ id: 'ALL' | PresenceStatus; label: string }> = [
  { id: 'ALL', label: 'All Floor 4' },
  { id: 'OPEN', label: 'Open' },
  { id: 'COFFEE', label: 'Coffee' },
  { id: 'TREATS', label: 'Sweets' },
  { id: 'CARPOOL', label: 'Carpool' },
];

export const OfficeMapCanvas: React.FC = () => {
  const { theme, geofence, updateDeskCoords, enterOfficeGeofence, setActiveTab } = useFloorPulse();
  const grid = useMemo(() => buildOfficeGrid(), []);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PresenceStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_COLLEAGUES[2].id); // Meera (Pantry Sweets)
  const [pingSentTo, setPingSentTo] = useState<string | null>(null);

  const filteredColleagues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INITIAL_COLLEAGUES.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      const room = OFFICE_ROOMS.find((r) => r.id === c.roomId);
      return (
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.team.toLowerCase().includes(q) ||
        c.statusNote.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        (room && room.name.toLowerCase().includes(q))
      );
    });
  }, [query, statusFilter]);

  const selectedColleague: ColleaguePin | null = useMemo(() => {
    return (
      filteredColleagues.find((c) => c.id === selectedId) ??
      INITIAL_COLLEAGUES.find((c) => c.id === selectedId) ??
      filteredColleagues[0] ??
      null
    );
  }, [filteredColleagues, selectedId]);

  const route = useMemo(() => {
    if (!geofence.monitoringActive || !geofence.deskCoords || !selectedColleague) {
      return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
    }
    return findShortestPath(grid, geofence.deskCoords, selectedColleague.coords);
  }, [grid, geofence.monitoringActive, geofence.deskCoords, selectedColleague]);

  const routePointsAttr = useMemo(() => {
    return route.path
      .map((pt) => `${pt.x * TILE_PX + TILE_PX / 2},${pt.y * TILE_PX + TILE_PX / 2}`)
      .join(' ');
  }, [route.path]);

  const handleTileClick = (pt: GridPoint) => {
    if (!geofence.monitoringActive) return;
    if (isWalkable(grid, pt)) {
      updateDeskCoords(pt);
    }
  };

  const handleSendPing = (colleague: ColleaguePin) => {
    setPingSentTo(colleague.id);
    window.setTimeout(() => setPingSentTo((curr) => (curr === colleague.id ? null : curr)), 3200);
  };

  const isDark = theme === 'dark';

  return (
    <section aria-label="Interactive top-down corporate office map" className="space-y-5">
      {/* Search + Status Filter Toolbar */}
      <div className="fp-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--fp-text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find colleague by skill (IAM, React, Payroll, Sweets)..."
            aria-label="Search colleagues by name, room, or skill"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border outline-none"
            style={{
              background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className="fp-btn px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                style={{
                  background: active ? 'var(--fp-accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                  color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Top-Down Game Map (Left 8 cols) + Colleague Inspector (Right 4 cols) */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive 20x14 Top-Down Office Floorplan */}
        <div className="lg:col-span-8 min-w-0 fp-card p-4 sm:p-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
              <span className="font-display font-bold text-sm tracking-tight">
                Floor 4 Interactive Tactical Blueprint
              </span>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-full border"
                style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
              >
                20&times;14 A* Grid
              </span>
            </div>

            {geofence.monitoringActive && route.steps > 0 ? (
              <div
                className="inline-flex items-center gap-2 text-xs font-mono px-3 py-1 rounded-full"
                style={{ background: 'var(--fp-accent-soft)', color: 'var(--fp-cyan)' }}
              >
                <Footprints className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  {route.distanceMeters}m &middot; ~{route.etaSeconds}s walk ({route.steps} tiles)
                </span>
              </div>
            ) : (
              <span className="text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                Click any open floor tile to move your position
              </span>
            )}
          </div>

          {/* Interactive SVG Game Map */}
          <div
            className="relative rounded-2xl overflow-hidden border"
            style={{
              borderColor: 'var(--fp-border)',
              background: isDark
                ? 'radial-gradient(circle at 50% 45%, #0d1630 0%, #050814 100%)'
                : '#f8fafc',
            }}
          >
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Interactive Floor 4 top-down office map with A-star pathfinding"
            >
              <defs>
                <filter id="fpNeonGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Base walkable grid + architectural walls/glass/desks */}
              {grid.map((row, y) =>
                row.map((tile, x) => {
                  const px = x * TILE_PX;
                  const py = y * TILE_PX;
                  if (tile === 0) {
                    return (
                      <rect
                        key={`${x}-${y}`}
                        x={px}
                        y={py}
                        width={TILE_PX}
                        height={TILE_PX}
                        fill={
                          y === 6 || y === 7
                            ? isDark
                              ? 'rgba(30, 41, 59, 0.35)'
                              : 'rgba(226, 232, 240, 0.55)'
                            : isDark
                              ? 'rgba(15, 23, 42, 0.45)'
                              : 'rgba(255, 255, 255, 0.85)'
                        }
                        stroke={isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.22)'}
                        strokeWidth="0.75"
                        className={geofence.monitoringActive ? 'cursor-pointer' : ''}
                        onClick={() => handleTileClick({ x, y })}
                      />
                    );
                  }
                  if (tile === 1) {
                    return (
                      <rect
                        key={`${x}-${y}`}
                        x={px + 1}
                        y={py + 1}
                        width={TILE_PX - 2}
                        height={TILE_PX - 2}
                        rx="4"
                        fill={isDark ? '#1e293b' : '#cbd5e1'}
                        stroke={isDark ? 'rgba(56, 189, 248, 0.24)' : '#94a3b8'}
                        strokeWidth="1"
                      />
                    );
                  }
                  if (tile === 2) {
                    return (
                      <rect
                        key={`${x}-${y}`}
                        x={px + 3}
                        y={py + 3}
                        width={TILE_PX - 6}
                        height={TILE_PX - 6}
                        rx="4"
                        fill={isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.16)'}
                        stroke={isDark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(2, 132, 199, 0.5)'}
                        strokeWidth="1.2"
                      />
                    );
                  }
                  // tile === 3 (Desk / Conference Table)
                  return (
                    <rect
                      key={`${x}-${y}`}
                      x={px + 4}
                      y={py + 5}
                      width={TILE_PX - 8}
                      height={TILE_PX - 10}
                      rx="6"
                      fill={isDark ? '#172554' : '#e0f2fe'}
                      stroke={isDark ? 'rgba(99, 102, 241, 0.45)' : 'rgba(2, 132, 199, 0.35)'}
                      strokeWidth="1.2"
                    />
                  );
                }),
              )}

              {/* Room Labels */}
              {OFFICE_ROOMS.map((room) => (
                <text
                  key={room.id}
                  x={room.bounds.x * TILE_PX + 8}
                  y={room.bounds.y * TILE_PX + 16}
                  fill={isDark ? 'rgba(148, 163, 184, 0.85)' : '#475569'}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  className="pointer-events-none"
                >
                  {room.shortLabel}
                </text>
              ))}

              {/* Central Corridor Label */}
              <text
                x={SVG_W / 2}
                y={7 * TILE_PX + 4}
                textAnchor="middle"
                fill={isDark ? 'rgba(148, 163, 184, 0.38)' : 'rgba(71, 85, 105, 0.45)'}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="2.5"
                className="pointer-events-none"
              >
                MAIN COLLABORATION CORRIDOR
              </text>

              {/* Animated A* Shortest-Path Trail */}
              {route.path.length > 1 && (
                <g className="pointer-events-none">
                  <polyline
                    points={routePointsAttr}
                    fill="none"
                    stroke="rgba(34, 211, 238, 0.28)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={routePointsAttr}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="fp-ribbon-anim"
                    filter="url(#fpNeonGlow)"
                  />
                </g>
              )}

              {/* Colleague Pins with Status Auras */}
              {INITIAL_COLLEAGUES.map((col) => {
                const cx = col.coords.x * TILE_PX + TILE_PX / 2;
                const cy = col.coords.y * TILE_PX + TILE_PX / 2;
                const meta = STATUS_META[col.status];
                const isSelected = selectedColleague?.id === col.id;
                const isVisible = filteredColleagues.some((f) => f.id === col.id);

                return (
                  <g
                    key={col.id}
                    onClick={() => setSelectedId(col.id)}
                    className="cursor-pointer"
                    opacity={isVisible ? 1 : 0.28}
                  >
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="22"
                        fill="none"
                        stroke={meta.ring}
                        strokeWidth="2"
                        strokeDasharray="4 4"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="16"
                      fill={meta.bg}
                      stroke={meta.ring}
                      strokeWidth={isSelected ? '2.2' : '1.4'}
                    />
                    <circle cx={cx} cy={cy} r="10.5" fill={meta.color} />
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fill="#050814"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="Outfit, sans-serif"
                    >
                      {col.initials}
                    </text>
                    <text
                      x={cx}
                      y={cy + 27}
                      textAnchor="middle"
                      fill={isDark ? '#e2e8f0' : '#0f172a'}
                      fontSize="9"
                      fontWeight="600"
                    >
                      {col.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              {/* Your Live Avatar (ONLY rendered when inside office geofence!) */}
              {geofence.monitoringActive && geofence.deskCoords && (
                <g className="pointer-events-none">
                  <circle
                    cx={geofence.deskCoords.x * TILE_PX + TILE_PX / 2}
                    cy={geofence.deskCoords.y * TILE_PX + TILE_PX / 2}
                    r="19"
                    fill="rgba(34, 211, 238, 0.18)"
                    stroke="#22d3ee"
                    strokeWidth="2"
                    filter="url(#fpNeonGlow)"
                  />
                  <circle
                    cx={geofence.deskCoords.x * TILE_PX + TILE_PX / 2}
                    cy={geofence.deskCoords.y * TILE_PX + TILE_PX / 2}
                    r="9"
                    fill="#ffffff"
                    stroke="#06b6d4"
                    strokeWidth="2.5"
                  />
                  <text
                    x={geofence.deskCoords.x * TILE_PX + TILE_PX / 2}
                    y={geofence.deskCoords.y * TILE_PX + TILE_PX / 2 + 29}
                    textAnchor="middle"
                    fill="#22d3ee"
                    fontSize="9.5"
                    fontWeight="800"
                  >
                    YOU
                  </text>
                </g>
              )}
            </svg>

            {/* Off-Campus Privacy Shield Overlay */}
            {!geofence.monitoringActive && (
              <div
                className="absolute inset-0 flex items-center justify-center p-6 backdrop-blur-sm"
                style={{ background: isDark ? 'rgba(5, 8, 20, 0.78)' : 'rgba(248, 250, 252, 0.85)' }}
              >
                <div className="fp-card max-w-md p-6 text-center space-y-4">
                  <div className="mx-auto h-12 w-12 rounded-2xl flex items-center justify-center bg-amber-500/15 border border-amber-500/35">
                    <WifiOff className="h-6 w-6 text-amber-400" />
                  </div>
                  <h3 className="font-display font-bold text-lg">
                    Off-Campus Privacy Shield Active
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
                    You left the office Wi-Fi / 180m geofence. FloorPulse immediately stopped
                    presence monitoring and wiped your desk coordinates to{' '}
                    <code className="font-mono">null</code>. Zero off-hours tracking.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={enterOfficeGeofence}
                      className="fp-btn fp-pill-cta px-4 py-2 rounded-full text-xs font-semibold"
                    >
                      Reconnect Office Wi-Fi
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('commute')}
                      className="fp-btn px-4 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
                      style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                    >
                      <Car className="h-3.5 w-3.5 text-emerald-400" />
                      Open Safe Commute
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Deep Focus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-400" /> Coffee Gupshup
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Pantry Sweets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Carpool
              </span>
            </div>
            <span className="font-mono">A* Manhattan Heuristic &middot; 1.5m/tile</span>
          </div>
        </div>

        {/* Right: Selected Colleague Inspector & Quick Directory */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          {selectedColleague && (
            <div className="fp-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-11 w-11 rounded-2xl flex items-center justify-center font-display font-bold text-white text-sm shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${selectedColleague.avatarGradient[0]}, ${selectedColleague.avatarGradient[1]})`,
                    }}
                  >
                    {selectedColleague.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base truncate">
                      {selectedColleague.name}
                    </h3>
                    <p className="text-xs truncate" style={{ color: 'var(--fp-text-muted)' }}>
                      {selectedColleague.role} &middot; {selectedColleague.team}
                    </p>
                  </div>
                </div>

                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                  style={{
                    background: STATUS_META[selectedColleague.status].bg,
                    color: STATUS_META[selectedColleague.status].color,
                  }}
                >
                  {STATUS_META[selectedColleague.status].label}
                </span>
              </div>

              <div
                className="p-3 rounded-xl text-xs leading-relaxed border"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.6)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                }}
              >
                <div className="flex items-center gap-1.5 font-semibold mb-1">
                  {selectedColleague.status === 'TREATS' ? (
                    <Cookie className="h-3.5 w-3.5 text-amber-400" />
                  ) : selectedColleague.status === 'COFFEE' ? (
                    <Coffee className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                  <span>Live Floor Status</span>
                </div>
                <p style={{ color: 'var(--fp-text-muted)' }}>{selectedColleague.statusNote}</p>
              </div>

              {/* Skills / Expertise Chips */}
              <div className="flex flex-wrap gap-1.5">
                {selectedColleague.skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setQuery(skill)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                    style={{
                      borderColor: 'var(--fp-border)',
                      color: 'var(--fp-text-muted)',
                    }}
                  >
                    #{skill}
                  </button>
                ))}
              </div>

              {/* Live Route Telemetry */}
              <div
                className="grid grid-cols-3 gap-2 pt-3 border-t text-center"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <div>
                  <div className="font-display font-bold text-base tabular-nums">
                    {geofence.monitoringActive ? `${route.distanceMeters}m` : '—'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Shortest Path
                  </div>
                </div>
                <div>
                  <div className="font-display font-bold text-base tabular-nums">
                    {geofence.monitoringActive ? `~${route.etaSeconds}s` : '—'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Walk ETA
                  </div>
                </div>
                <div>
                  <div className="font-display font-bold text-base truncate">
                    {OFFICE_ROOMS.find((r) => r.id === selectedColleague.roomId)?.shortLabel.split(
                      ' ',
                    )[0] ?? 'Floor 4'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Zone
                  </div>
                </div>
              </div>

              {/* Action CTA */}
              <div className="pt-1">
                {selectedColleague.status === 'DEEP_FOCUS' ? (
                  <button
                    type="button"
                    onClick={() => handleSendPing(selectedColleague)}
                    className="fp-btn w-full py-2.5 px-4 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-2"
                    style={{
                      borderColor: 'rgba(239, 68, 68, 0.4)',
                      background: 'rgba(239, 68, 68, 0.1)',
                      color: '#fca5a5',
                    }}
                  >
                    {pingSentTo === selectedColleague.id ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        Async Note Queued (Focus Respected)
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        Respect Deep Focus &middot; Queue Async Ping
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendPing(selectedColleague)}
                    className="fp-btn fp-pill-cta w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    {pingSentTo === selectedColleague.id ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Ping Sent to {selectedColleague.name.split(' ')[0]}!
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        Wave &amp; Walk Over ({route.etaSeconds}s)
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact Matched Colleagues List */}
          <div className="fp-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider" style={{ color: 'var(--fp-text-muted)' }}>
                Floor 4 Directory ({filteredColleagues.length})
              </span>
              <Navigation className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {filteredColleagues.map((col) => {
                const active = selectedColleague?.id === col.id;
                const meta = STATUS_META[col.status];
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setSelectedId(col.id)}
                    className="fp-btn w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{col.name}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--fp-text-muted)' }}>
                        {col.skills.slice(0, 3).join(' · ')}
                      </div>
                    </div>
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ background: meta.color }}
                      title={meta.label}
                    />
                  </button>
                );
              })}

              {filteredColleagues.length === 0 && (
                <div className="py-6 text-center text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  <MapPin className="h-4 w-4 mx-auto mb-1 opacity-60" />
                  No colleagues match &ldquo;{query}&rdquo;. Try IAM, React, Sweets, or Carpool.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
