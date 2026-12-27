import React from 'react';
import {
  ArrowRight,
  Car,
  Compass,
  GitBranch,
  Moon,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { FloorPulseProvider, useFloorPulse } from './state/FloorPulseStore';
import { PrivacyGeofenceBar } from './components/PrivacyGeofenceBar';
import { OfficeMapCanvas } from './components/OfficeMapCanvas';
import { CultureBeaconStrip } from './components/CultureBeaconModal';
import { SafeCommuteDrawer } from './components/SafeCommuteDrawer';
import { CarpoolBoard } from './components/CarpoolBoard';
import { PromotionMindmap } from './components/PromotionMindmap';
import { TeamQuestsPanel } from './components/TeamQuestsPanel';
import { SafetyShieldPanel } from './components/SafetyShieldModal';
import { LiveAmplifyArchitecture } from './components/LiveAmplifyArchitecture';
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
    geofence,
    leaveOfficeGeofence,
    enterOfficeGeofence,
  } = useFloorPulse();

  const scrollToMap = () => {
    setActiveTab('map');
    const el = document.getElementById('live-office-map');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col fp-starfield">
      {/* Slim Top Navbar */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          background: theme === 'dark' ? 'rgba(5, 8, 20, 0.88)' : 'rgba(255, 255, 255, 0.92)',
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

        {/* Live Privacy-First Geofence & Real GPS Control Strip */}
        <PrivacyGeofenceBar />
      </header>

      <main id="main-workspace" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-10 space-y-10">
        {activeTab === 'map' && (
          <>
            {/* Compact Editorial Hero Header */}
            <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl leading-[1.08]">
                  Make your office{' '}
                  <span className="fp-gradient-word">connected</span>,{' '}
                  <span className="fp-gradient-word">safe</span> &amp; energizing.
                </h1>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
                  Search colleagues by skill, route through Floor 4 with live A* pathfinding, and
                  disconnect automatically the second you leave office Wi-Fi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={scrollToMap}
                  className="fp-btn px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center gap-2"
                  style={{
                    background: theme === 'dark' ? '#ffffff' : '#090d16',
                    color: theme === 'dark' ? '#050814' : '#ffffff',
                  }}
                >
                  Jump to Floor 4 Map
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('safety')}
                  className="fp-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border inline-flex items-center gap-2"
                  style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
                >
                  <ShieldAlert className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
                  Confidential Safety Shield
                </button>
              </div>
            </section>

            {/* Full Interactive Top-Down Office Game Map */}
            <div id="live-office-map">
              <OfficeMapCanvas />
            </div>

            {/* Live Culture Beacons (Coffee Gupshup, Pantry Sweets, Office Events) */}
            <CultureBeaconStrip />

            {/* Live Simulated AWS Amplify Zero-Trust Architecture Console */}
            <LiveAmplifyArchitecture />
          </>
        )}

        {activeTab === 'commute' && (
          <div className="space-y-8">
            <div className="space-y-2">
              <h1 className="font-display font-bold text-3xl sm:text-4xl">
                Safe Commute <span className="fp-gradient-word">Home</span> &amp; Carpool Hub
              </h1>
              <p className="text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Verify your assigned company cab, attach personal Uber/Ola live tracking links, check
                in when you reach home safely, or share a verified colleague carpool corridor.
              </p>
            </div>
            <SafeCommuteDrawer />
            <CarpoolBoard />
          </div>
        )}

        {activeTab === 'mindmap' && (
          <div className="space-y-8">
            <div className="space-y-2">
              <h1 className="font-display font-bold text-3xl sm:text-4xl">
                KPI Quests &amp; <span className="fp-gradient-word">Promotion Mindmap</span>
              </h1>
              <p className="text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Align manager goals visually, track clear promotion milestones, celebrate team
                wins, and protect sustainable focus with the anti-burnout guard.
              </p>
            </div>
            <PromotionMindmap />
            <TeamQuestsPanel />
          </div>
        )}

        {activeTab === 'safety' && (
          <div className="space-y-8">
            <div className="space-y-2">
              <h1 className="font-display font-bold text-3xl sm:text-4xl">
                Confidential <span className="fp-gradient-word">Safety Shield</span>
              </h1>
              <p className="text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Every employee deserves a respectful, harassment-free, and safe workplace. Report
                concerns anonymously with strict owner-scoped privacy on AWS Amplify.
              </p>
            </div>
            <SafetyShieldPanel />
          </div>
        )}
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
