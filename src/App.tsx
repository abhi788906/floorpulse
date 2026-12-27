import React from 'react';
import {
  ArrowRight,
  Car,
  Coffee,
  Compass,
  GitBranch,
  MapPinOff,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { FloorPulseProvider, useFloorPulse } from './state/FloorPulseStore';
import type { WorkspaceTab } from './services/amplifyClient';

const NAV_TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
  { id: 'map', label: 'Office Map', icon: <Compass className="h-4 w-4" /> },
  { id: 'commute', label: 'Safe Commute', icon: <Car className="h-4 w-4" /> },
  { id: 'mindmap', label: 'KPI Mindmap', icon: <GitBranch className="h-4 w-4" /> },
  { id: 'safety', label: 'Safety Shield', icon: <ShieldAlert className="h-4 w-4" /> },
];

const Shell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    session,
    geofence,
    leaveOfficeGeofence,
    enterOfficeGeofence,
  } = useFloorPulse();

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col fp-starfield">
      {/* Slim Top Navbar (Tech Stack Playbook inspired precision) */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          background: theme === 'dark' ? 'rgba(5, 8, 20, 0.86)' : 'rgba(255, 255, 255, 0.9)',
          borderColor: 'var(--fp-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center font-display font-bold text-white text-sm border"
              style={{
                background: 'linear-gradient(135deg, #06b6d4, #6366f1)',
                borderColor: 'rgba(255,255,255,0.2)',
              }}
            >
              FP
            </div>
            <div className="font-display font-bold text-lg tracking-tight">FloorPulse</div>
          </div>

          <nav aria-label="Primary workspace navigation" className="hidden md:flex items-center gap-6">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="fp-btn inline-flex items-center gap-2 text-sm font-medium py-1.5"
                  style={{
                    color: active ? 'var(--fp-text)' : 'var(--fp-text-muted)',
                    borderBottom: active ? '2px solid var(--fp-cyan)' : '2px solid transparent',
                  }}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="fp-btn h-9 w-9 rounded-full border flex items-center justify-center"
              style={{ background: 'var(--fp-surface)', borderColor: 'var(--fp-border)' }}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={geofence.monitoringActive ? leaveOfficeGeofence : enterOfficeGeofence}
              className="fp-btn fp-pill-cta inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-semibold shrink-0"
            >
              {geofence.monitoringActive ? (
                <>
                  <Wifi className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Office Wi-Fi &middot; Live</span>
                  <span className="sm:hidden">Wi-Fi Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Check In</span>
                </>
              )}
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Slim Privacy Geofence Announcement Strip */}
        <div
          className="border-t py-2 px-4 text-center text-xs flex flex-wrap items-center justify-center gap-3"
          style={{
            background: theme === 'dark' ? 'rgba(17, 24, 51, 0.72)' : 'rgba(241, 245, 249, 0.9)',
            borderColor: 'var(--fp-border)',
            color: 'var(--fp-text-muted)',
          }}
        >
          <span className="inline-flex flex-wrap items-center justify-center gap-1.5 max-w-full">
            {geofence.monitoringActive ? (
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            ) : (
              <MapPinOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            )}
            {geofence.monitoringActive ? (
              <span>
                Privacy-First Geofence Active &middot;{' '}
                <span className="font-semibold" style={{ color: 'var(--fp-cyan)' }}>
                  {session.officeName} ({geofence.deskCoords?.x}, {geofence.deskCoords?.y})
                </span>{' '}
                auto-wipes outside office Wi-Fi
              </span>
            ) : (
              <span>
                Off-Campus Privacy Shield Engaged &middot;{' '}
                <span className="font-semibold text-amber-400">
                  All floor coordinates wiped &amp; monitoring stopped
                </span>
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={geofence.monitoringActive ? leaveOfficeGeofence : enterOfficeGeofence}
            className="fp-btn px-3 py-0.5 rounded-full text-xs font-semibold border"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          >
            {geofence.monitoringActive ? 'Simulate Leave Office ›' : 'Reconnect Office Wi-Fi ›'}
          </button>
        </div>
      </header>

      {/* Asymmetric Editorial Hero + Luminous Top-Down Map Orbital Preview */}
      <main id="main-workspace" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <section className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: High-Contrast Editorial Headline & CTAs */}
          <div className="lg:col-span-6 min-w-0 space-y-6">
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl leading-[1.06]">
              Make your office{' '}
              <span className="fp-gradient-word">connected</span>,{' '}
              <span className="fp-gradient-word">safe</span> &amp; energizing.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--fp-text-muted)' }}>
              Find the right colleague on a live top-down office map that auto-disconnects when you leave campus. Track company cabs or rides home safely, align KPIs on a promotion mindmap, and spark coffee &amp; pantry moments without burnout.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('map')}
                className="fp-btn px-6 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2"
                style={{
                  background: theme === 'dark' ? '#ffffff' : '#090d16',
                  color: theme === 'dark' ? '#050814' : '#ffffff',
                }}
              >
                Explore Live Office Map
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('safety')}
                className="fp-btn px-4 py-3 rounded-xl text-sm font-medium inline-flex items-center gap-2"
                style={{ color: 'var(--fp-text-muted)' }}
              >
                <ShieldAlert className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
                Confidential Safety Shield &darr;
              </button>
            </div>

            {/* Proof Metrics Strip */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t" style={{ borderColor: 'var(--fp-border)' }}>
              <div>
                <div className="font-display font-bold text-2xl tabular-nums">0-Track</div>
                <div className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  Off-campus auto-wipe
                </div>
              </div>
              <div>
                <div className="font-display font-bold text-2xl tabular-nums">$0.00</div>
                <div className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  Amplify Free Tier idle
                </div>
              </div>
              <div>
                <div className="font-display font-bold text-2xl tabular-nums">6 Modules</div>
                <div className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  Map, Cab, KPI &amp; Safety
                </div>
              </div>
            </div>
          </div>

          {/* Right: Luminous Orbital Top-Down Office Preview Graphic */}
          <div className="lg:col-span-6 min-w-0 relative">
            <div
              className="fp-card p-5 sm:p-6 relative overflow-hidden"
              style={{
                background:
                  theme === 'dark'
                    ? 'radial-gradient(circle at 50% 45%, rgba(6,182,212,0.16), rgba(11,16,34,0.96) 72%)'
                    : 'radial-gradient(circle at 50% 45%, rgba(2,132,199,0.08), #ffffff 72%)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono font-semibold uppercase tracking-wider" style={{ color: 'var(--fp-cyan)' }}>
                  LIVE FLOOR 4 PREVIEW &middot; TOP-DOWN ENGINE
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                  <Coffee className="h-3.5 w-3.5 text-amber-400" />
                  3 Active Beacons
                </span>
              </div>

              <svg viewBox="0 0 540 340" className="w-full h-auto" role="img" aria-label="FloorPulse top-down office map preview">
                <defs>
                  <linearGradient id="fpGlowRing" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.8" />
                  </linearGradient>
                  <pattern id="fpFloorGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.10)" strokeWidth="1" />
                  </pattern>
                </defs>

                {/* Floor canvas */}
                <rect x="10" y="10" width="520" height="320" rx="16" fill="url(#fpFloorGrid)" stroke="rgba(56,189,248,0.22)" strokeWidth="1" />

                {/* Orbital light ribbons echoing Tech Stack Playbook aesthetic */}
                <ellipse cx="270" cy="170" rx="235" ry="128" fill="none" stroke="url(#fpGlowRing)" strokeWidth="1.2" opacity="0.35" className="fp-ribbon-anim" />

                {/* Architectural Rooms */}
                <rect x="34" y="34" width="160" height="106" rx="12" fill={theme === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(241,245,249,0.9)'} stroke="rgba(56,189,248,0.35)" strokeWidth="1.2" />
                <text x="48" y="54" fill={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize="10" fontFamily="JetBrains Mono, monospace">CLOUD SEC POD</text>

                <rect x="220" y="34" width="146" height="106" rx="12" fill={theme === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(241,245,249,0.9)'} stroke="rgba(99,102,241,0.35)" strokeWidth="1.2" />
                <text x="234" y="54" fill={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize="10" fontFamily="JetBrains Mono, monospace">GLASS WAR ROOM</text>

                <rect x="392" y="34" width="114" height="106" rx="12" fill={theme === 'dark' ? 'rgba(245,158,11,0.12)' : 'rgba(254,243,199,0.85)'} stroke="rgba(245,158,11,0.5)" strokeWidth="1.2" />
                <text x="406" y="54" fill={theme === 'dark' ? '#fbbf24' : '#b45309'} fontSize="10" fontFamily="JetBrains Mono, monospace">PANTRY TREATS</text>

                <rect x="34" y="206" width="190" height="98" rx="12" fill={theme === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(241,245,249,0.9)'} stroke="rgba(34,211,238,0.35)" strokeWidth="1.2" />
                <text x="48" y="226" fill={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize="10" fontFamily="JetBrains Mono, monospace">COFFEE GUPSHUP LOUNGE</text>

                <rect x="260" y="206" width="246" height="98" rx="12" fill={theme === 'dark' ? 'rgba(15,23,42,0.55)' : 'rgba(241,245,249,0.9)'} stroke="rgba(56,189,248,0.35)" strokeWidth="1.2" />
                <text x="274" y="226" fill={theme === 'dark' ? '#94a3b8' : '#475569'} fontSize="10" fontFamily="JetBrains Mono, monospace">RECEPTION &amp; SAFE CAB BAY</text>

                {/* Animated A* Shortest-Path Trail (routed cleanly through corridor doorways) */}
                <path
                  d="M 114 140 L 114 173 L 448 173 L 448 140"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="fp-ribbon-anim"
                />

                {/* Your Avatar (with luminous aura) */}
                <circle cx="114" cy="90" r="18" fill="rgba(34,211,238,0.16)" stroke="#06b6d4" strokeWidth="1.5" />
                <circle cx="114" cy="90" r="8" fill="#06b6d4" />
                <text x="114" y="124" textAnchor="middle" fill={theme === 'dark' ? '#e2e8f0' : '#0f172a'} fontSize="10" fontWeight="600">You (Open)</text>

                {/* Deep Focus Colleague */}
                <circle cx="293" cy="90" r="17" fill="rgba(239,68,68,0.14)" stroke="#ef4444" strokeWidth="1.4" />
                <circle cx="293" cy="90" r="8" fill="#ef4444" />
                <text x="293" y="124" textAnchor="middle" fill={theme === 'dark' ? '#fca5a5' : '#b91c1c'} fontSize="10" fontWeight="600">Deep Focus</text>

                {/* Pantry Treat Beacon */}
                <circle cx="448" cy="90" r="18" fill="rgba(245,158,11,0.20)" stroke="#f59e0b" strokeWidth="1.6" />
                <circle cx="448" cy="90" r="8" fill="#f59e0b" />
                <text x="448" y="124" textAnchor="middle" fill={theme === 'dark' ? '#fde68a' : '#b45309'} fontSize="10" fontWeight="600">Sweets +5</text>

                {/* Coffee Gupshup Beacon */}
                <circle cx="128" cy="260" r="17" fill="rgba(99,102,241,0.20)" stroke="#6366f1" strokeWidth="1.5" />
                <circle cx="128" cy="260" r="8" fill="#6366f1" />
                <text x="128" y="292" textAnchor="middle" fill={theme === 'dark' ? '#c7d2fe' : '#4338ca'} fontSize="10" fontWeight="600">Chai in 5m</text>

                {/* Cab Bay Node */}
                <circle cx="384" cy="260" r="17" fill="rgba(16,185,129,0.20)" stroke="#10b981" strokeWidth="1.5" />
                <circle cx="384" cy="260" r="8" fill="#10b981" />
                <text x="384" y="292" textAnchor="middle" fill={theme === 'dark' ? '#a7f3d0' : '#047857'} fontSize="10" fontWeight="600">Cab #KA01 Ready</text>
              </svg>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export const App: React.FC = () => (
  <FloorPulseProvider>
    <Shell />
  </FloorPulseProvider>
);

export default App;
