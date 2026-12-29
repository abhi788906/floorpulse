import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Car,
  Cloud,
  Coffee,
  Compass,
  GitBranch,
  HelpCircle,
  Home,
  MessageSquare,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  User,
  X,
} from 'lucide-react';
import { FloorPulseProvider, useFloorPulse } from './state/FloorPulseStore';
import { PrivacyGeofenceBar } from './components/PrivacyGeofenceBar';
import { OfficeMapCanvas } from './components/OfficeMapCanvas';
import { CultureBeaconStrip } from './components/CultureBeaconModal';
import { AuthAccountModal } from './components/AuthAccountModal';
import { CommandPalette } from './components/CommandPalette';
import { HomeLandingPage } from './components/HomeLandingPage';
import { SmartShiftBanner } from './components/SmartShiftBanner';
import type { WorkspaceTab } from './services/amplifyClient';

// Code-split secondary workspace panels for fast initial paint & smaller core bundle
const SafeCommuteDrawer = lazy(() =>
  import('./components/SafeCommuteDrawer').then((m) => ({ default: m.SafeCommuteDrawer })),
);
const CarpoolBoard = lazy(() =>
  import('./components/CarpoolBoard').then((m) => ({ default: m.CarpoolBoard })),
);
const PromotionMindmap = lazy(() =>
  import('./components/PromotionMindmap').then((m) => ({ default: m.PromotionMindmap })),
);
const TeamQuestsPanel = lazy(() =>
  import('./components/TeamQuestsPanel').then((m) => ({ default: m.TeamQuestsPanel })),
);
const SafetyShieldPanel = lazy(() =>
  import('./components/SafetyShieldModal').then((m) => ({ default: m.SafetyShieldPanel })),
);
const LiveAmplifyArchitecture = lazy(() =>
  import('./components/LiveAmplifyArchitecture').then((m) => ({
    default: m.LiveAmplifyArchitecture,
  })),
);
const TeamChatPanel = lazy(() =>
  import('./components/TeamChatPanel').then((m) => ({ default: m.TeamChatPanel })),
);
const JiraIntegrationsHub = lazy(() =>
  import('./components/JiraIntegrationsHub').then((m) => ({ default: m.JiraIntegrationsHub })),
);
const FocusCoachPanel = lazy(() =>
  import('./components/FocusCoachPanel').then((m) => ({ default: m.FocusCoachPanel })),
);

const PanelSkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div
    className="fp-card p-8 animate-pulse space-y-3"
    role="status"
    aria-live="polite"
    aria-label={`Loading ${label}`}
  >
    <div className="h-5 w-48 rounded bg-slate-700/40" />
    <div className="h-3 w-80 max-w-full rounded bg-slate-700/30" />
    <div className="h-44 w-full rounded-xl bg-slate-700/20" />
  </div>
);

const NAV_TABS: Array<{ id: WorkspaceTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: <Home className="h-3.5 w-3.5 shrink-0" /> },
  { id: 'map', label: 'Map', shortLabel: 'Map', icon: <Compass className="h-3.5 w-3.5 shrink-0" /> },
  { id: 'workhub', label: 'Chat', shortLabel: 'Chat', icon: <MessageSquare className="h-3.5 w-3.5 shrink-0" /> },
  { id: 'commute', label: 'Commute', shortLabel: 'Cab', icon: <Car className="h-3.5 w-3.5 shrink-0" /> },
  { id: 'mindmap', label: 'KPIs', shortLabel: 'KPIs', icon: <GitBranch className="h-3.5 w-3.5 shrink-0" /> },
  { id: 'safety', label: 'Safety', shortLabel: 'Safe', icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> },
];

const Shell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    session,
    userFloor,
    channels,
    beacons,
  } = useFloorPulse();

  const [accountOpen, setAccountOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [archModalOpen, setArchModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [showMapTips, setShowMapTips] = useState(() => {
    try {
      return sessionStorage.getItem('fp_dismissed_map_tips') !== '1';
    } catch {
      return true;
    }
  });

  const unreadCount = channels.reduce((sum, ch) => sum + ch.unread, 0);

  // Global Cmd+K / Ctrl+K shortcut to open Quick Jump and '?' for keyboard help
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === '?' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcutsOpen]);

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col fp-starfield">
      {/* Clean, Customer-Obsessed Sticky Top Navigation */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          background: theme === 'dark' ? 'rgba(5, 8, 20, 0.90)' : 'rgba(255, 255, 255, 0.94)',
          borderColor: 'var(--fp-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center font-display font-bold text-white text-sm border"
              style={{
                background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
                borderColor: 'rgba(255,255,255,0.2)',
              }}
            >
              FP
            </div>
            <div className="font-display font-bold text-lg tracking-tight">FloorPulse</div>
          </button>

          <nav aria-label="Primary workspace navigation" className="hidden md:flex items-center gap-6">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="fp-btn inline-flex items-center gap-1.5 text-sm font-medium py-1.5 relative whitespace-nowrap shrink-0"
                  style={{
                    color: active ? 'var(--fp-text)' : 'var(--fp-text-muted)',
                    borderBottom: active ? '2px solid var(--fp-cyan)' : '2px solid transparent',
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === 'workhub' && unreadCount > 0 && (
                    <span className="h-4 min-w-[16px] px-1 rounded-full bg-cyan-400 text-[#050814] text-[10px] font-bold inline-flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {/* Discoverable ⌘K Quick Jump */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick jump search (Command K)"
              className="fp-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0"
              style={{
                background: 'var(--fp-surface)',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text-muted)',
              }}
            >
              <Search className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden sm:inline font-mono text-[11px] opacity-80">&#8984;K</kbd>
            </button>

            {/* Keyboard Shortcuts Help (?) */}
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Open keyboard shortcuts help"
              title="Keyboard shortcuts (?)"
              className="fp-btn h-8 w-8 rounded-lg border flex items-center justify-center shrink-0"
              style={{ background: 'var(--fp-surface)', borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {/* Profile / Cognito Sign In */}
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label="Open workspace profile and account settings"
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                background: 'var(--fp-surface)',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            >
              <User className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline max-w-[96px] truncate">
                {session.mode === 'AMPLIFY_AUTH' ? session.userName.split(' ')[0] : 'Sign In'}
              </span>
              <span className="font-mono text-[10px]" style={{ color: 'var(--fp-text-muted)' }}>
                {userFloor}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="fp-btn h-8 w-8 rounded-lg border flex items-center justify-center shrink-0"
              style={{ background: 'var(--fp-surface)', borderColor: 'var(--fp-border)' }}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Slim Privacy Geofence Strip — shown inside active workspace tabs only (keeps Homepage clean) */}
        {activeTab !== 'home' && <PrivacyGeofenceBar />}
      </header>

      <main
        id="main-workspace"
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12 space-y-8"
      >
        {activeTab === 'home' && (
          <HomeLandingPage
            onOpenAuth={() => setAccountOpen(true)}
            onOpenArchitecture={() => setArchModalOpen(true)}
          />
        )}

        {activeTab === 'map' && (
          <>
            {/* Compact, Action-First Employee Workspace Strip (Zero Marketing Fluff!) */}
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                  Welcome back,{' '}
                  <span className="fp-gradient-word">{session.userName.split(' ')[0]}</span>
                </h1>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--fp-text-muted)' }}>
                  Find teammates across Floors 1, 4 &amp; 5, grab coffee, or jump straight to your
                  chats &amp; cab.
                </p>
              </div>

              {/* 1-Click Everyday Task Shortcuts */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('workhub')}
                  className="fp-btn px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--fp-surface)',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                >
                  <MessageSquare className="h-3.5 w-3.5 text-cyan-400" />
                  Team Chat {unreadCount > 0 ? `(${unreadCount})` : ''}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('commute')}
                  className="fp-btn px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--fp-surface)',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                >
                  <Car className="h-3.5 w-3.5 text-emerald-400" />
                  My Cab &amp; Carpool
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('culture-beacons');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="fp-btn px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--fp-surface)',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                >
                  <Coffee className="h-3.5 w-3.5 text-amber-400" />
                  Coffee &amp; Sweets ({beacons.length})
                </button>

                <button
                  type="button"
                  onClick={() => setArchModalOpen(true)}
                  className="fp-btn px-3.5 py-2 rounded-xl text-xs font-mono border inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--fp-surface)',
                    borderColor: 'rgba(34, 211, 238, 0.35)',
                    color: 'var(--fp-cyan)',
                  }}
                >
                  <Cloud className="h-3.5 w-3.5" />
                  AWS Architecture
                </button>
              </div>
            </section>

            {/* Primary Focus: Multi-Floor Interactive Office Map */}
            {showMapTips && (
              <div
                className="px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{
                  background: 'var(--fp-accent-soft)',
                  borderColor: 'rgba(56, 189, 248, 0.35)',
                  color: 'var(--fp-text)',
                }}
              >
                <span>
                  <strong style={{ color: 'var(--fp-cyan)' }}>Quick Tips:</strong> Click any tile or
                  press <kbd className="font-mono px-1 rounded border">WASD</kbd> to walk &middot;
                  Toggle <strong>Quiet Break</strong> to mute nudges &middot; Press{' '}
                  <kbd className="font-mono px-1 rounded border">⌘K</kbd> or{' '}
                  <kbd className="font-mono px-1 rounded border">?</kbd> anytime.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowMapTips(false);
                    try {
                      sessionStorage.setItem('fp_dismissed_map_tips', '1');
                    } catch {
                      // ignore storage quota errors
                    }
                  }}
                  className="fp-btn text-[11px] font-mono underline shrink-0"
                  style={{ color: 'var(--fp-cyan)' }}
                >
                  Got it
                </button>
              </div>
            )}
            <SmartShiftBanner />
            <div id="live-office-map">
              <OfficeMapCanvas />
            </div>

            {/* Live Culture Beacons */}
            <div id="culture-beacons">
              <CultureBeaconStrip />
            </div>
          </>
        )}

        {activeTab === 'workhub' && (
          <div className="space-y-8">
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-2xl sm:text-3xl">
                Encrypted <span className="fp-gradient-word">Team Chat</span>, Jira &amp; Apps
              </h1>
              <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Client-side AES-256-GCM DMs &amp; study pods with inviter-controlled history
                cutoffs, plus clearly labeled simulated Slack/Teams/Jira connectors.
              </p>
            </div>
            <Suspense fallback={<PanelSkeleton label="Team Chat" />}>
              <TeamChatPanel />
              <JiraIntegrationsHub />
            </Suspense>
          </div>
        )}

        {activeTab === 'commute' && (
          <div className="space-y-8">
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-2xl sm:text-3xl">
                Safe Commute <span className="fp-gradient-word">Home</span> &amp; Carpools
              </h1>
              <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Check your assigned company cab, monitor personal Uber/Ola rides, confirm safe
                arrival home, or reserve a colleague carpool seat.
              </p>
            </div>
            <Suspense fallback={<PanelSkeleton label="Safe Commute" />}>
              <SafeCommuteDrawer />
              <CarpoolBoard />
            </Suspense>
          </div>
        )}

        {activeTab === 'mindmap' && (
          <div className="space-y-8">
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-2xl sm:text-3xl">
                KPI Quests &amp; <span className="fp-gradient-word">Promotion Mindmap</span>
              </h1>
              <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Employee-owned career growth milestones, private PBKDF2-salted co-learner matching,
                and sustainable focus sessions.
              </p>
            </div>
            <Suspense fallback={<PanelSkeleton label="Career Mindmap" />}>
              <FocusCoachPanel />
              <PromotionMindmap />
              <TeamQuestsPanel />
            </Suspense>
          </div>
        )}

        {activeTab === 'safety' && (
          <div className="space-y-8">
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-2xl sm:text-3xl">
                Confidential <span className="fp-gradient-word">Safety Shield</span>
              </h1>
              <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--fp-text-muted)' }}>
                Report workplace harassment, unsafe commutes, or burnout pressure confidentially
                with PostgreSQL 17 RLS isolation and append-only audit logging.
              </p>
            </div>
            <Suspense fallback={<PanelSkeleton label="Safety Shield" />}>
              <SafetyShieldPanel />
            </Suspense>
          </div>
        )}
      </main>

      {/* Sticky Mobile Bottom Tab Bar (< md) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl px-1.5 py-2 grid grid-cols-6 gap-1"
        style={{
          background: theme === 'dark' ? 'rgba(5, 8, 20, 0.95)' : 'rgba(255, 255, 255, 0.97)',
          borderColor: 'var(--fp-border)',
        }}
      >
        {NAV_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={`mob-${tab.id}`}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="fp-btn flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-semibold relative"
              style={{
                background: active ? 'var(--fp-accent-soft)' : 'transparent',
                color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
              }}
            >
              {tab.icon}
              <span className="truncate">{tab.shortLabel}</span>
              {tab.id === 'workhub' && unreadCount > 0 && (
                <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-cyan-400" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Dedicated AWS Amplify Architecture & DevSecOps Drills Modal (Cleanly separated from daily employee view!) */}
      {archModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto"
          style={{ background: 'rgba(5, 8, 20, 0.82)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Live AWS Amplify Architecture and DevSecOps Console"
          onClick={() => setArchModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl my-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setArchModalOpen(false)}
                className="fp-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
                style={{
                  background: 'var(--fp-surface)',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              >
                <X className="h-3.5 w-3.5" /> Close Architecture View
              </button>
            </div>
            <Suspense fallback={<PanelSkeleton label="AWS Architecture Console" />}>
              <LiveAmplifyArchitecture />
            </Suspense>
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ background: 'rgba(5, 8, 20, 0.80)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts help"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="fp-card p-6 w-full max-w-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">Keyboard Shortcuts</h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close keyboard shortcuts"
                className="fp-btn p-1 rounded-lg border"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-2.5 text-xs">
              {[
                ['WASD / Arrow Keys', 'Walk tile-by-tile across the 3-floor campus map'],
                ['Click any floor tile', 'Auto-walk along cached A* shortest path'],
                ['⌘K / Ctrl+K', 'Open Quick Jump command palette'],
                ['?', 'Toggle this keyboard shortcuts reference'],
                ['Esc', 'Close active modal or drawer'],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <dt className="font-mono font-semibold px-2 py-0.5 rounded border" style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-cyan)' }}>
                    {key}
                  </dt>
                  <dd className="text-right" style={{ color: 'var(--fp-text-muted)' }}>
                    {desc}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}

      <div className="sr-only" role="status" aria-live="polite">
        Active workspace section: {activeTab}
      </div>

      <AuthAccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenArchitecture={() => setArchModalOpen(true)}
      />
    </div>
  );
};

export const App: React.FC = () => (
  <FloorPulseProvider>
    <Shell />
  </FloorPulseProvider>
);

export default App;
