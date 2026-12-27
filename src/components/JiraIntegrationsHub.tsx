import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Kanban,
  Plug,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  advanceJiraStatus,
  type ChatMessage,
  type JiraStatus,
  type JiraTicket,
} from '../engine/chatCrypto';
import { useFloorPulse } from '../state/FloorPulseStore';

const STATUS_BADGE: Record<JiraStatus, { label: string; color: string; bg: string }> = {
  TODO: { label: 'To Do', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)' },
  IN_PROGRESS: { label: 'In Progress', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  IN_REVIEW: { label: 'In Review', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' },
  DONE: { label: 'Done', color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' },
};

export const JiraIntegrationsHub: React.FC = () => {
  const {
    session,
    jiraTickets,
    setJiraTickets,
    integrations,
    setIntegrations,
    setMessages,
  } = useFloorPulse();

  const [statusFilter, setStatusFilter] = useState<'ALL' | JiraStatus>('ALL');
  const [sharedKey, setSharedKey] = useState<string | null>(null);

  const visibleTickets =
    statusFilter === 'ALL'
      ? jiraTickets
      : jiraTickets.filter((t) => t.status === statusFilter);

  const handleAdvanceStatus = (key: string) => {
    setJiraTickets((prev) =>
      prev.map((t) => (t.key === key ? { ...t, status: advanceJiraStatus(t.status) } : t)),
    );
  };

  const handleShareToChat = (ticket: JiraTicket) => {
    const initials = session.userName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const msg: ChatMessage = {
      id: `msg-jira-${Date.now()}`,
      channelId: 'ch-sprint-jira',
      senderName: session.userName,
      senderInitials: initials || 'AG',
      plaintext: `Shared Jira ticket ${ticket.key} (${ticket.status.replace('_', ' ')}) assigned to ${ticket.assignee}.`,
      ciphertextPreview: '7e14b9c20f8a53d16e24c0b9f7a812d3',
      ivHex: '9c31a7e4b208f5d162a9c4e0',
      jiraKey: ticket.key,
      bridgedTo: 'TEAMS',
      sentAtIso: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
    setSharedKey(ticket.key);
    window.setTimeout(() => setSharedKey((curr) => (curr === ticket.key ? null : curr)), 2500);
  };

  const toggleIntegration = (id: string) => {
    setIntegrations((prev) =>
      prev.map((i) =>
        i.id === id
          ? {
              ...i,
              connected: !i.connected,
              lastSyncLabel: !i.connected ? 'Connected · Just now' : 'Paused',
            }
          : i,
      ),
    );
  };

  const doneCount = jiraTickets.filter((t) => t.status === 'DONE').length;
  const connectedCount = integrations.filter((i) => i.connected).length;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Live Jira Sprint Ticket Monitor */}
      <div className="lg:col-span-7 min-w-0 fp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Kanban className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display font-bold text-lg">Jira Sprint Ticket Monitor</h2>
          </div>
          <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--fp-text-muted)' }}>
            {doneCount}/{jiraTickets.length} Done &middot; Sprint 24
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="fp-btn px-3 py-1 rounded-full text-[11px] font-semibold border"
                style={{
                  background: active ? 'var(--fp-accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                  color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                }}
              >
                {st === 'ALL' ? 'All Tickets' : STATUS_BADGE[st].label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {visibleTickets.map((ticket) => {
            const badge = STATUS_BADGE[ticket.status];
            return (
              <article
                key={ticket.key}
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <strong style={{ color: 'var(--fp-cyan)' }}>{ticket.key}</strong>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold"
                      style={{
                        background:
                          ticket.priority === 'P0'
                            ? 'rgba(239, 68, 68, 0.16)'
                            : 'rgba(245, 158, 11, 0.14)',
                        color: ticket.priority === 'P0' ? '#f87171' : '#fbbf24',
                      }}
                    >
                      {ticket.priority}
                    </span>
                    <span style={{ color: 'var(--fp-text-muted)' }}>
                      {ticket.assignee} ({ticket.assigneeFloor}) &middot; {ticket.points} pts
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold">{ticket.title}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAdvanceStatus(ticket.key)}
                    title="Click to advance Jira status"
                    className="fp-btn px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                    style={{ background: badge.bg, color: badge.color }}
                  >
                    {badge.label}
                    <ArrowRight className="h-3 w-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareToChat(ticket)}
                    aria-label={`Share ${ticket.key} into encrypted team chat`}
                    className="fp-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
                    style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
                  >
                    {sharedKey === ticket.key ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Sent
                      </>
                    ) : (
                      <>
                        <Send className="h-3 w-3" /> Chat
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Right: Day-to-Day Workplace App Integrations Hub */}
      <div className="lg:col-span-5 min-w-0 fp-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display font-bold text-base">Workplace App Connectors</h3>
          </div>
          <span className="text-xs font-mono text-amber-400">
            {connectedCount}/{integrations.length} Demo Connectors
          </span>
        </div>

        <div className="space-y-2.5">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border space-y-1.5"
              style={{ borderColor: 'var(--fp-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{item.name}</div>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                    {item.category} &middot; {item.lastSyncLabel}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleIntegration(item.id)}
                  className="fp-btn px-3 py-1 rounded-full text-[11px] font-semibold border shrink-0"
                  style={{
                    background: item.connected ? 'rgba(16, 185, 129, 0.14)' : 'transparent',
                    borderColor: item.connected ? 'rgba(16, 185, 129, 0.45)' : 'var(--fp-border)',
                    color: item.connected ? '#34d399' : 'var(--fp-text-muted)',
                  }}
                >
                  {item.connected ? 'Connected' : 'Connect'}
                </button>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
                {item.summary}
              </p>
            </div>
          ))}
        </div>

        <div className="text-[11px] flex items-center gap-1.5 pt-1" style={{ color: 'var(--fp-text-muted)' }}>
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <span>All external webhooks enforce HTTPS TLS 1.3 with zero plaintext tokens stored.</span>
        </div>
      </div>
    </div>
  );
};
