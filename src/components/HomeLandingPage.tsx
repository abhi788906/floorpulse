import React from 'react';
import {
  ArrowRight,
  Car,
  Cloud,
  Compass,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { useFloorPulse } from '../state/FloorPulseStore';
import type { WorkspaceTab } from '../services/amplifyClient';

interface HomeLandingPageProps {
  onOpenAuth: () => void;
  onOpenArchitecture: () => void;
}

export const HomeLandingPage: React.FC<HomeLandingPageProps> = ({
  onOpenAuth,
  onOpenArchitecture,
}) => {
  const { session, setActiveTab } = useFloorPulse();

  const quickEntries: Array<{
    label: string;
    hint: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      label: 'Office Map',
      hint: '3 floors · A* lift routing',
      icon: <Compass className="h-4 w-4 text-cyan-400 shrink-0" />,
      onClick: () => setActiveTab('map' as WorkspaceTab),
    },
    {
      label: 'Safe Commute',
      hint: '4-digit OTP · carpools',
      icon: <Car className="h-4 w-4 text-emerald-400 shrink-0" />,
      onClick: () => setActiveTab('commute' as WorkspaceTab),
    },
    {
      label: 'Safety Shield',
      hint: 'Anonymous · EthicsDesk',
      icon: <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />,
      onClick: () => setActiveTab('safety' as WorkspaceTab),
    },
    {
      label: 'AWS Architecture',
      hint: 'Live HTTP 401 & wipe drills',
      icon: <Cloud className="h-4 w-4 text-amber-400 shrink-0" />,
      onClick: onOpenArchitecture,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto py-12 sm:py-20 space-y-16">
      {/* Minimalist Focal Hero */}
      <section className="space-y-6">
        <p
          className="text-xs font-mono tracking-wide inline-flex items-center gap-2"
          style={{ color: 'var(--fp-cyan)' }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>AWS Amplify Gen 3 &middot; Aurora PostgreSQL 17 RLS &middot; Better Auth</span>
        </p>

        <h1 className="font-display font-bold text-4xl sm:text-6xl tracking-tight leading-[1.06] max-w-3xl">
          Your hybrid office,{' '}
          <span style={{ color: 'var(--fp-cyan)' }}>without the surveillance.</span>
        </h1>

        <p
          className="text-base sm:text-lg leading-relaxed max-w-2xl"
          style={{ color: 'var(--fp-text-muted)' }}
        >
          Find teammates across 3 floors with A* routing, verify late-shift cabs, and report safety
          concerns privately — with automatic off-campus coordinate wipe.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className="fp-btn fp-pill-cta inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            <span>Open 3-Floor Map</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className="fp-btn inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold border whitespace-nowrap"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          >
            <UserPlus className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              {session.mode === 'AMPLIFY_AUTH'
                ? `Signed In · ${session.userName.split(' ')[0]}`
                : 'Sign In / Judge Mode'}
            </span>
          </button>
        </div>
      </section>

      {/* Single Hairline Proof Strip */}
      <section
        aria-label="Key privacy and serverless guarantees"
        className="grid sm:grid-cols-3 gap-8 py-8 border-y"
        style={{ borderColor: 'var(--fp-border)' }}
      >
        <div>
          <div className="font-display font-bold text-2xl tabular-nums text-emerald-400">
            0 Bytes
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--fp-text-muted)' }}>
            Off-campus GPS retained after leaving 180m geofence
          </div>
        </div>

        <div>
          <div className="font-display font-bold text-2xl tabular-nums text-amber-400">
            18+ RLS
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--fp-text-muted)' }}>
            PostgreSQL 17 kernel policies block cross-user &amp; anon reads
          </div>
        </div>

        <div>
          <div className="font-display font-bold text-2xl tabular-nums">
            $0 / mo
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--fp-text-muted)' }}>
            AWS Amplify Gen 3 Basic Free Plan (1 ACU Serverless Postgres)
          </div>
        </div>
      </section>

      {/* Clean 4-Tile Quick Jump */}
      <section aria-label="Quick navigation" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {quickEntries.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="fp-btn text-left p-4 rounded-xl border flex flex-col justify-between gap-3"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              {item.icon}
              <ArrowRight className="h-3.5 w-3.5 opacity-50" style={{ color: 'var(--fp-text-muted)' }} />
            </div>
            <div>
              <div className="font-display font-semibold text-sm">{item.label}</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--fp-text-muted)' }}>
                {item.hint}
              </div>
            </div>
          </button>
        ))}
      </section>
    </div>
  );
};
