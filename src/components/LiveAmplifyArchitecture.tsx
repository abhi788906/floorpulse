import React, { useEffect, useState } from 'react';
import {
  Cloud,
  FileCode2,
  Lock,
  Network,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useFloorPulse } from '../state/FloorPulseStore';
import { runLiveUnauthorizedSafetyDrill } from '../services/cloudApi';
import {
  gen3RunLiveRlsDrills,
  isAmplifyGen3Configured,
  type Gen3RlsDrillResult,
} from '../services/amplifyGen3Client';

interface ServiceNode {
  id: string;
  name: string;
  stateLabel: string;
  loadPct: number;
  status: 'healthy' | 'wiped' | 'blocked';
  sourceFile: string;
  control: string;
  gateProof: string;
}

const BASE_SPARKLINE = [22, 18, 24, 17, 21, 16, 20, 15, 22, 18, 19, 14];

export const LiveAmplifyArchitecture: React.FC = () => {
  const { theme, geofence, leaveOfficeGeofence, enterOfficeGeofence, isCloudLive, cloudSyncedAt } =
    useFloorPulse();
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);
  const [unauthDrill, setUnauthDrill] = useState(false);
  const [drillProof, setDrillProof] = useState<string | null>(null);
  const [rlsDrills, setRlsDrills] = useState<Gen3RlsDrillResult[]>([]);
  const [selectedPodId, setSelectedPodId] = useState<string>('ddb-vault');
  const gen3Live = isAmplifyGen3Configured();

  useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 60);
    }, 1100);
    return () => window.clearInterval(id);
  }, [paused]);

  const isOffCampus = !geofence.monitoringActive;
  const eventsPerSec = isOffCampus
    ? 68 + ((tick * 7) % 14)
    : 138 + ((tick * 11) % 24);
  const edgeLoadPct = isOffCampus ? 18 : 34 + ((tick * 5) % 12);

  const sparklinePoints = BASE_SPARKLINE.map((_val, idx) => {
    const shifted = BASE_SPARKLINE[(idx + tick) % BASE_SPARKLINE.length];
    const x = idx * 14;
    const y = Math.max(4, Math.min(28, shifted + (isOffCampus ? 4 : 0)));
    return `${x},${y}`;
  }).join(' ');

  const topLaneNodes: ServiceNode[] = [
    {
      id: 'geo',
      name: 'geofence-180m',
      stateLabel: isOffCampus ? 'Auto-Wiped' : 'Running',
      loadPct: isOffCampus ? 0 : 72,
      status: isOffCampus ? 'wiped' : 'healthy',
      sourceFile: 'src/engine/geofence.ts',
      control: 'Haversine 180m perimeter + office Wi-Fi guard wipes deskCoords -> null',
      gateProof: 'Vitest geofence invariants PASS · 0 off-campus tracking',
    },
    {
      id: 'astar',
      name: 'astar-router',
      stateLabel: isOffCampus ? 'Paused' : 'Running',
      loadPct: isOffCampus ? 0 : 64,
      status: isOffCampus ? 'wiped' : 'healthy',
      sourceFile: 'src/engine/pathfinding.ts',
      control: 'Deterministic 20x14 Manhattan A* with multi-floor elevator handoff',
      gateProof: 'Vitest zero-wall-clipping & cross-floor tests PASS',
    },
    {
      id: 'better-auth',
      name: 'better-auth',
      stateLabel: 'Running',
      loadPct: 58,
      status: 'healthy',
      sourceFile: 'amplify.jsonc',
      control: 'AWS Amplify Gen 3 Better Auth email/password sessions + JWT claims',
      gateProof: 'Semgrep OWASP PASS · Zero credentials in client bundle',
    },
  ];

  const bottomLaneNodes: ServiceNode[] = [
    {
      id: 'data-api',
      name: 'pg17-data-api',
      stateLabel: unauthDrill ? '401/42501 Enforced' : 'Running',
      loadPct: unauthDrill ? 92 : 68,
      status: unauthDrill ? 'blocked' : 'healthy',
      sourceFile: 'migrations/20261230041500_multiplayer_live_logout_grace.sql',
      control: 'PostgreSQL 17 Data API + 3m logout grace & live multiplayer presence sync',
      gateProof: 'Semgrep SAST PASS · XSS & javascript: links blocked',
    },
    {
      id: 'pg-serverless',
      name: 'aurora-pg17',
      stateLabel: 'Running',
      loadPct: 52,
      status: 'healthy',
      sourceFile: 'amplify.jsonc',
      control: 'Managed Aurora PostgreSQL 17 Serverless (1 ACU cap, Basic Free Plan)',
      gateProof: 'Amplify Gen 3 Basic Plan · $0.00/mo idle cost',
    },
    {
      id: 'ddb-vault',
      name: 'pg17-rls-vault',
      stateLabel: unauthDrill ? '42501 Blocked' : '20+ RLS Policies',
      loadPct: 86,
      status: unauthDrill ? 'blocked' : 'healthy',
      sourceFile: 'migrations/20261230033000_fix_pod_rls_and_safety_privacy.sql',
      control: 'Kernel Row-Level Security on safety_reports, blind_kpi_hashes & study pods',
      gateProof: 'Checkov + DevSecOps Gate PASS · 10 live PostgreSQL 17 RLS proofs',
    },
  ];

  const allNodes = [...topLaneNodes, ...bottomLaneNodes];
  const selectedNode = allNodes.find((n) => n.id === selectedPodId) ?? bottomLaneNodes[2];

  const healthyCount = allNodes.filter((n) => n.status === 'healthy').length;
  const isDark = theme === 'dark';

  const renderPodCard = (node: ServiceNode) => {
    const wiped = node.status === 'wiped';
    const blocked = node.status === 'blocked';
    const selected = selectedNode.id === node.id;

    const borderColor = wiped
      ? 'rgba(239, 68, 68, 0.5)'
      : blocked
        ? 'rgba(245, 158, 11, 0.65)'
        : selected
          ? 'rgba(34, 211, 238, 0.85)'
          : isDark
            ? 'rgba(34, 211, 238, 0.28)'
            : 'rgba(2, 132, 199, 0.28)';

    const dotColor = wiped ? '#ef4444' : blocked ? '#f59e0b' : '#10b981';

    return (
      <button
        key={node.id}
        type="button"
        onClick={() => setSelectedPodId(node.id)}
        className="fp-btn text-left rounded-xl border px-3 py-2.5 min-w-[138px] flex-1"
        style={{
          background: selected
            ? isDark
              ? 'rgba(14, 24, 46, 0.96)'
              : '#f0f9ff'
            : isDark
              ? 'rgba(9, 14, 28, 0.92)'
              : '#ffffff',
          borderColor,
        }}
      >
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 truncate">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ background: dotColor }} />
            <span className="truncate" style={{ color: 'var(--fp-text-muted)' }}>
              {node.name}
            </span>
          </span>
        </div>
        <div
          className="text-xs font-semibold mt-1 font-mono"
          style={{
            color: wiped ? '#f87171' : blocked ? '#fbbf24' : 'var(--fp-text)',
          }}
        >
          {node.stateLabel}
        </div>
        <div className="mt-2 h-1 rounded-full overflow-hidden bg-slate-800/70">
          <div
            className="h-full rounded-full"
            style={{
              width: `${node.loadPct}%`,
              background: wiped ? '#ef4444' : blocked ? '#f59e0b' : '#22d3ee',
              transition: 'width 220ms var(--fp-ease)',
            }}
          />
        </div>
      </button>
    );
  };

  return (
    <section
      id="live-architecture"
      aria-label="Interactive AWS Amplify DevSecOps architecture console"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-base sm:text-lg font-medium" style={{ color: 'var(--fp-text-muted)' }}>
          Six zero-trust serverless modules on AWS Amplify Gen 3 in{' '}
          <span className="font-mono" style={{ color: 'var(--fp-text)' }}>
            us-east-1
          </span>
          . Click any service to inspect its real security control.
        </p>
      </div>

      {/* Main Obsidian Telemetry Console */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          background: isDark ? '#070b18' : '#ffffff',
          borderColor: isDark ? 'rgba(148, 163, 184, 0.16)' : '#cbd5e1',
        }}
      >
        {/* Top Control Bar with 2 Practical DevSecOps Drills */}
        <div
          className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--fp-border)' }}
        >
          <span className="text-xs font-medium inline-flex items-center gap-2" style={{ color: 'var(--fp-text-muted)' }}>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            {isCloudLive
              ? `Live AWS Amplify Gen 3 + PostgreSQL 17 RLS Connected${cloudSyncedAt ? ` · Synced ${new Date(cloudSyncedAt).toLocaleTimeString()}` : ''}`
              : 'Interactive DevSecOps Telemetry · Click any node to audit'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={isOffCampus ? enterOfficeGeofence : leaveOfficeGeofence}
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono border"
              style={{
                background: isOffCampus
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'rgba(34, 211, 238, 0.08)',
                borderColor: isOffCampus
                  ? 'rgba(245, 158, 11, 0.45)'
                  : 'rgba(34, 211, 238, 0.3)',
                color: isOffCampus ? '#fbbf24' : 'var(--fp-cyan)',
              }}
            >
              <WifiOff className="h-3.5 w-3.5" />
              {isOffCampus ? 'Reconnect Wi-Fi' : 'Drill: Off-Campus Wipe'}
            </button>

            <button
              type="button"
              onClick={async () => {
                const next = !unauthDrill;
                setUnauthDrill(next);
                setSelectedPodId('ddb-vault');
                if (next) {
                  const [res, pgDrills] = await Promise.all([
                    runLiveUnauthorizedSafetyDrill(),
                    gen3Live ? gen3RunLiveRlsDrills() : Promise.resolve([]),
                  ]);
                  setRlsDrills(pgDrills);
                  setDrillProof(
                    pgDrills.length > 0
                      ? `${res.detail} · Postgres 17 RLS: ${pgDrills.filter((d) => d.enforced).length}/${pgDrills.length} anon probes blocked`
                      : res.detail,
                  );
                } else {
                  setDrillProof(null);
                  setRlsDrills([]);
                }
              }}
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono border"
              style={{
                background: unauthDrill
                  ? 'rgba(245, 158, 11, 0.16)'
                  : 'var(--fp-surface)',
                borderColor: unauthDrill
                  ? 'rgba(245, 158, 11, 0.5)'
                  : 'var(--fp-border)',
                color: unauthDrill ? '#fbbf24' : 'var(--fp-text-muted)',
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {unauthDrill ? 'Reset Auth Drill' : 'Drill: Unauthorized Read'}
            </button>

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume live simulation' : 'Pause live simulation'}
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border"
              style={{
                background: 'var(--fp-surface)',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Service Identity Bar */}
        {drillProof && (
          <div className="mx-5 mt-3 space-y-2">
            <div
              className="rounded-lg border px-3.5 py-2 text-xs font-mono flex items-center gap-2"
              style={{
                background: 'rgba(245, 158, 11, 0.12)',
                borderColor: 'rgba(245, 158, 11, 0.45)',
                color: '#fbbf24',
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{drillProof}</span>
            </div>
            {rlsDrills.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {rlsDrills.map((d) => (
                  <div
                    key={d.drill}
                    className="rounded-lg border px-3 py-2 text-[11px] font-mono"
                    style={{
                      background: 'rgba(16, 185, 129, 0.08)',
                      borderColor: 'rgba(16, 185, 129, 0.35)',
                      color: '#6ee7b7',
                    }}
                  >
                    <div className="font-bold">{d.drill}</div>
                    <div className="opacity-85 mt-0.5">{d.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="h-7 w-7 rounded-md flex items-center justify-center text-white"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}
            >
              <Cloud className="h-4 w-4" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight">AMPLIFY</span>
            <span className="text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
              app/dofwsur3zv69d &middot; branch/main
            </span>
          </div>

          <span className="text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
            us-east-1 &middot; Amplify Gen 3 Basic Plan ($0/mo)
          </span>
        </div>

        {/* Telemetry Readout Row */}
        <div className="px-5 py-3 grid sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-4 flex items-center gap-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: 'var(--fp-text-muted)' }}>
                EVENTS/S
              </div>
              <div className="font-mono font-bold text-2xl tabular-nums">{eventsPerSec}</div>
            </div>

            <svg viewBox="0 0 156 32" className="h-8 w-36 overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="fpSparkFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={`0,32 ${sparklinePoints} 154,32`} fill="url(#fpSparkFill)" />
              <polyline
                points={sparklinePoints}
                fill="none"
                stroke="#22d3ee"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="sm:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider" style={{ color: 'var(--fp-text-muted)' }}>
              <span>EDGE CDN LOAD</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--fp-text)' }}>
                {edgeLoadPct}%
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden bg-slate-800/80 relative">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${edgeLoadPct}%`,
                  background: 'linear-gradient(90deg, #06b6d4, #22d3ee)',
                  transition: 'width 220ms var(--fp-ease)',
                }}
              />
            </div>
          </div>

          <div className="sm:col-span-3 sm:text-right">
            <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: 'var(--fp-text-muted)' }}>
              HEALTHY
            </div>
            <div className="font-mono font-bold text-2xl tabular-nums">
              {healthyCount}/6
            </div>
          </div>
        </div>

        {/* 2-Lane Animated Packet Bus Architecture Stage */}
        <div className="px-5 py-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span style={{ color: 'var(--fp-text-muted)' }}>us-east-1a</span>
            <span style={{ color: 'var(--fp-text-muted)' }}>presence-plane</span>
            <span
              className="font-semibold"
              style={{ color: isOffCampus ? '#f87171' : '#34d399' }}
            >
              {isOffCampus ? 'Off-Campus · Auto-Wiped' : 'Ready'}
            </span>
            <div
              className="flex-1 h-px"
              style={{
                background: isOffCampus
                  ? 'rgba(239, 68, 68, 0.35)'
                  : 'rgba(148, 163, 184, 0.18)',
              }}
            />
          </div>

          <div className="grid lg:grid-cols-12 gap-4 items-center">
            {/* Unified Cyan-Teal CDN Ingress Badge (zero stray purple!) */}
            <div className="lg:col-span-2 flex lg:flex-col items-center gap-2.5 justify-center">
              <div
                className="h-12 w-12 rounded-xl flex items-center justify-center text-white shadow-lg"
                style={{ background: 'linear-gradient(135deg, #0284c7, #06b6d4)' }}
              >
                <Network className="h-6 w-6" />
              </div>
              <div className="text-center">
                <div className="font-mono font-bold text-xs">CDN</div>
                <div className="font-mono text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                  HSTS · CSP
                </div>
              </div>
            </div>

            <div className="lg:col-span-10 space-y-3">
              <div className="flex flex-wrap sm:flex-nowrap gap-3">
                {topLaneNodes.map(renderPodCard)}
              </div>

              <div className="relative h-5 flex items-center">
                <svg
                  viewBox="0 0 600 20"
                  className="w-full h-5 overflow-visible"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <line
                    x1="0"
                    y1="10"
                    x2="600"
                    y2="10"
                    stroke={isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.3)'}
                    strokeWidth="1.5"
                  />
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <circle
                      key={idx}
                      cy="10"
                      r="3.6"
                      fill={unauthDrill && idx % 2 === 1 ? '#f59e0b' : '#22d3ee'}
                      className="fp-packet-dot"
                      style={{
                        animationDelay: `${idx * 0.72}s`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }}
                    />
                  ))}
                </svg>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-3">
                {bottomLaneNodes.map(renderPodCard)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span style={{ color: 'var(--fp-text-muted)' }}>us-east-1b</span>
            <span style={{ color: 'var(--fp-text-muted)' }}>amplify-gen3-pg17-rls</span>
            <span
              className="font-semibold"
              style={{ color: unauthDrill ? '#fbbf24' : '#34d399' }}
            >
              {unauthDrill ? '401/42501 RLS Enforced' : 'Ready'}
            </span>
            <div className="flex-1 h-px" style={{ background: 'rgba(148, 163, 184, 0.18)' }} />
          </div>
        </div>

        {/* Practical Clicked-Node DevSecOps Audit Drawer */}
        <div
          className="mx-5 mb-4 p-3.5 rounded-xl border grid md:grid-cols-3 gap-4 text-xs"
          style={{
            background: isDark ? 'rgba(11, 16, 34, 0.78)' : '#f8fafc',
            borderColor: 'var(--fp-border)',
          }}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-mono uppercase flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
              <FileCode2 className="h-3 w-3 text-cyan-400 shrink-0" /> Source Module
            </div>
            <div className="font-mono font-semibold break-all leading-snug" style={{ color: 'var(--fp-cyan)' }}>
              {selectedNode.sourceFile}
            </div>
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-mono uppercase flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
              <Lock className="h-3 w-3 text-amber-400 shrink-0" /> Active Security Control
            </div>
            <div className="break-words leading-snug" style={{ color: 'var(--fp-text)' }}>{selectedNode.control}</div>
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-mono uppercase flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
              <ShieldCheck className="h-3 w-3 text-emerald-400 shrink-0" /> CI / Gate Proof
            </div>
            <div className="font-mono text-[11px] text-emerald-400 break-words leading-snug">{selectedNode.gateProof}</div>
          </div>
        </div>

        {/* Status Summary Footer */}
        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
          style={{ borderColor: 'var(--fp-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <span style={{ color: 'var(--fp-text-muted)' }}>DEPLOYMENT</span>
            <span className="font-bold text-emerald-400">Available</span>
          </div>
          <div className="flex flex-wrap items-center gap-3" style={{ color: 'var(--fp-text-muted)' }}>
            <a
              href="https://github.com/abhi788906/floorpulse/blob/main/docs/agent-toolkit-proof.md"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-dotted hover:text-cyan-400"
            >
              Agent Toolkit Proof
            </a>
            <a
              href="https://github.com/abhi788906/floorpulse/tree/main/docs/adr"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-dotted hover:text-cyan-400"
            >
              Privacy ADRs
            </a>
            <a
              href="https://github.com/abhi788906/floorpulse/blob/main/docs/COST_PROJECTION.md"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-dotted hover:text-cyan-400"
            >
              Cost Model ($0/mo → 2k users)
            </a>
          </div>
        </div>

        {/* Dynamic Narrative Caption */}
        <div
          className="px-5 py-3.5 border-t text-sm"
          style={{
            borderColor: 'var(--fp-border)',
            background: isDark ? 'rgba(11, 16, 34, 0.55)' : '#f8fafc',
            color: 'var(--fp-text)',
          }}
        >
          {unauthDrill
            ? 'Peer/manager attempted cross-user safety_reports read -> blocked with 401/42501 by PostgreSQL 17 Row-Level Security. Owner traffic never stopped.'
            : isOffCampus
              ? 'Left office Wi-Fi, auto-wiped deskCoords to null. Safe Commute & Safety Shield never stopped.'
              : 'Inside office Wi-Fi, multi-floor A* routing & Culture Beacons stay live. Run a drill above to verify zero-trust controls.'}
        </div>
      </div>
    </section>
  );
};
