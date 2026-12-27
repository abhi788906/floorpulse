import React, { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Cloud,
  Compass,
  GitBranch,
  Kanban,
  MessageSquare,
  Search,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { INITIAL_COLLEAGUES } from '../data/officeFloorplan';
import { useFloorPulse } from '../state/FloorPulseStore';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenArchitecture: () => void;
}

interface QuickItem {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onOpenArchitecture,
}) => {
  const { theme, setActiveTab, jiraTickets, channels } = useFloorPulse();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const items: QuickItem[] = useMemo(() => {
    const navItems: QuickItem[] = [
      {
        id: 'go-map',
        group: 'Jump To',
        label: 'Multi-Floor Office Map (F1 · F4 · F5)',
        hint: 'Find colleagues & walk routes',
        icon: <Compass className="h-4 w-4 text-cyan-400" />,
        run: () => setActiveTab('map'),
      },
      {
        id: 'go-chat',
        group: 'Jump To',
        label: 'Encrypted Team Chat & Jira Board',
        hint: 'DMs, GIFs, Slack/Teams & Sprint tickets',
        icon: <MessageSquare className="h-4 w-4 text-cyan-400" />,
        run: () => setActiveTab('workhub'),
      },
      {
        id: 'go-commute',
        group: 'Jump To',
        label: 'Safe Commute Home & Office Carpools',
        hint: 'Company cab, Uber/Ola monitor & SOS',
        icon: <Car className="h-4 w-4 text-emerald-400" />,
        run: () => setActiveTab('commute'),
      },
      {
        id: 'go-kpi',
        group: 'Jump To',
        label: 'KPI Promotion Mindmap & Anti-Burnout Guard',
        hint: 'Track career growth & team quests',
        icon: <GitBranch className="h-4 w-4 text-amber-400" />,
        run: () => setActiveTab('mindmap'),
      },
      {
        id: 'go-safety',
        group: 'Jump To',
        label: 'Confidential Workplace Safety Shield',
        hint: 'Anonymous harassment & safety reporting',
        icon: <ShieldAlert className="h-4 w-4 text-red-400" />,
        run: () => setActiveTab('safety'),
      },
      {
        id: 'go-arch',
        group: 'Engineering & Security',
        label: 'Live AWS Amplify Architecture & Security Drills',
        hint: 'Inspect Zero-Trust controls & run live drills',
        icon: <Cloud className="h-4 w-4 text-amber-400" />,
        run: () => onOpenArchitecture(),
      },
    ];

    const peopleItems: QuickItem[] = INITIAL_COLLEAGUES.map((c) => ({
      id: `person-${c.id}`,
      group: 'Colleagues',
      label: `${c.name} (${c.floorId})`,
      hint: `${c.role} · ${c.skills.slice(0, 2).join(', ')}`,
      icon: <User className="h-4 w-4 text-sky-400" />,
      run: () => setActiveTab('map'),
    }));

    const ticketItems: QuickItem[] = jiraTickets.map((t) => ({
      id: `jira-${t.key}`,
      group: 'Jira Tickets',
      label: `${t.key}: ${t.title}`,
      hint: `${t.status.replace('_', ' ')} · ${t.assignee}`,
      icon: <Kanban className="h-4 w-4 text-cyan-400" />,
      run: () => setActiveTab('workhub'),
    }));

    const chatItems: QuickItem[] = channels.map((ch) => ({
      id: `chat-${ch.id}`,
      group: 'Encrypted Chats',
      label: ch.name,
      hint: ch.topic,
      icon: <MessageSquare className="h-4 w-4 text-emerald-400" />,
      run: () => setActiveTab('workhub'),
    }));

    return [...navItems, ...peopleItems, ...ticketItems, ...chatItems];
  }, [setActiveTab, onOpenArchitecture, jiraTickets, channels]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 8);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.hint.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [items, query]);

  if (!open) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4 backdrop-blur-sm"
      style={{ background: 'rgba(5, 8, 20, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump command palette"
      onClick={onClose}
    >
      <div
        className="fp-card w-full max-w-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 py-3 border-b flex items-center gap-3"
          style={{ borderColor: 'var(--fp-border)' }}
        >
          <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump anywhere: colleague, floor, Jira ticket, cab, safety..."
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--fp-text)' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="fp-btn h-7 w-7 rounded-lg border flex items-center justify-center"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                setQuery('');
                onClose();
              }}
              className="fp-btn w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3"
              style={{
                background: isDark ? 'transparent' : '#ffffff',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold truncate">{item.label}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fp-text-muted)' }}>
                    {item.hint}
                  </div>
                </div>
              </div>
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded border shrink-0"
                style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
              >
                {item.group}
              </span>
            </button>
          ))}

          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--fp-text-muted)' }}>
              No matches for &ldquo;{query}&rdquo;. Try Priya, SEC-412, Cab, or Safety.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
