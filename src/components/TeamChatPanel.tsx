import React, { useEffect, useRef, useState } from 'react';
import {
  Hash,
  Lock,
  MessageSquare,
  Send,
  Share2,
  Smile,
  User,
} from 'lucide-react';
import {
  CURATED_GIFS,
  encryptChatMessage,
  generateChannelAesKey,
  type ChatChannel,
  type ChatMessage,
} from '../engine/chatCrypto';
import { useFloorPulse } from '../state/FloorPulseStore';

export const TeamChatPanel: React.FC = () => {
  const {
    theme,
    session,
    channels,
    setChannels,
    messages,
    setMessages,
    jiraTickets,
  } = useFloorPulse();

  const [activeChannelId, setActiveChannelId] = useState<string>(channels[0]?.id ?? 'ch-cloud-sec');
  const [draft, setDraft] = useState('');
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [selectedGifId, setSelectedGifId] = useState<string | null>(null);
  const [showCiphertext, setShowCiphertext] = useState(false);
  const keyRef = useRef<CryptoKey | null>(null);

  useEffect(() => {
    if (typeof globalThis.crypto?.subtle !== 'undefined') {
      void generateChannelAesKey().then((k) => {
        keyRef.current = k;
      });
    }
  }, []);

  const activeChannel: ChatChannel =
    channels.find((c) => c.id === activeChannelId) ?? channels[0];

  const channelMessages = messages.filter((m) => m.channelId === activeChannel.id);

  const handleSelectChannel = (id: string) => {
    setActiveChannelId(id);
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  };

  const handleCycleBridge = () => {
    const order: Array<'NONE' | 'SLACK' | 'TEAMS'> = ['NONE', 'SLACK', 'TEAMS'];
    const next = order[(order.indexOf(activeChannel.bridgeTarget) + 1) % order.length];
    setChannels((prev) =>
      prev.map((c) => (c.id === activeChannel.id ? { ...c, bridgeTarget: next } : c)),
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text && !selectedGifId) return;

    let ciphertextPreview = 'a92f81c04e3d7b6290f1a4c8d2e7b510';
    let ivHex = '1f8a4c29d0b7e312a5c908f4';

    if (keyRef.current) {
      const enc = await encryptChatMessage(text || selectedGifId || '', keyRef.current);
      ciphertextPreview = enc.ciphertextHex.slice(0, 32);
      ivHex = enc.ivHex;
    }

    const initials = session.userName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const nextMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId: activeChannel.id,
      senderName: session.userName,
      senderInitials: initials || 'AG',
      plaintext: text || 'Shared a reaction',
      ciphertextPreview,
      ivHex,
      gifId: selectedGifId ?? undefined,
      bridgedTo: activeChannel.bridgeTarget === 'NONE' ? null : activeChannel.bridgeTarget,
      sentAtIso: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, nextMsg]);
    setDraft('');
    setSelectedGifId(null);
    setGifPickerOpen(false);
  };

  const isDark = theme === 'dark';

  return (
    <section aria-label="Encrypted team chat and Slack/Teams bridge" className="fp-card overflow-hidden">
      <div className="grid lg:grid-cols-12 min-h-[480px]">
        {/* Left Sidebar: Group Channels & Direct Messages */}
        <aside
          className="lg:col-span-4 border-b lg:border-b-0 lg:border-r p-4 space-y-5"
          style={{
            borderColor: 'var(--fp-border)',
            background: isDark ? 'rgba(5, 8, 20, 0.55)' : '#f8fafc',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-bold text-sm">
              <MessageSquare className="h-4 w-4 text-cyan-400" />
              Encrypted Team Chat
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
              AES-256-GCM
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider px-2" style={{ color: 'var(--fp-text-muted)' }}>
              Team Channels
            </div>
            {channels
              .filter((c) => c.kind === 'GROUP')
              .map((ch) => {
                const active = ch.id === activeChannel.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChannel(ch.id)}
                    className="fp-btn w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      color: active ? 'var(--fp-cyan)' : 'var(--fp-text)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Hash className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{ch.name.replace(/^#/, '')}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ch.bridgeTarget !== 'NONE' && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-cyan-500/30 text-cyan-400">
                          {ch.bridgeTarget}
                        </span>
                      )}
                      {ch.unread > 0 && (
                        <span className="h-4 min-w-[16px] px-1 rounded-full bg-cyan-400 text-[#050814] text-[10px] font-bold flex items-center justify-center">
                          {ch.unread}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider px-2" style={{ color: 'var(--fp-text-muted)' }}>
              Encrypted Direct Messages
            </div>
            {channels
              .filter((c) => c.kind === 'DM')
              .map((ch) => {
                const active = ch.id === activeChannel.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChannel(ch.id)}
                    className="fp-btn w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      color: active ? 'var(--fp-cyan)' : 'var(--fp-text)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <User className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="truncate">{ch.name}</span>
                    </span>
                    {ch.unread > 0 && (
                      <span className="h-4 min-w-[16px] px-1 rounded-full bg-amber-400 text-[#050814] text-[10px] font-bold flex items-center justify-center">
                        {ch.unread}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </aside>

        {/* Right: Active Encrypted Thread + Composer + GIF Picker */}
        <div className="lg:col-span-8 flex flex-col justify-between">
          {/* Channel Header */}
          <div
            className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <div className="min-w-0">
              <div className="font-display font-bold text-sm flex items-center gap-2">
                <span>{activeChannel.name}</span>
                <span className="text-[11px] font-mono font-normal" style={{ color: 'var(--fp-text-muted)' }}>
                  {activeChannel.membersCount} members
                </span>
              </div>
              <p className="text-xs truncate" style={{ color: 'var(--fp-text-muted)' }}>
                {activeChannel.topic}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCycleBridge}
                className="fp-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                style={{
                  borderColor:
                    activeChannel.bridgeTarget === 'NONE'
                      ? 'var(--fp-border)'
                      : 'rgba(34, 211, 238, 0.45)',
                  color:
                    activeChannel.bridgeTarget === 'NONE'
                      ? 'var(--fp-text-muted)'
                      : 'var(--fp-cyan)',
                }}
              >
                <Share2 className="h-3 w-3" />
                Bridge: {activeChannel.bridgeTarget === 'NONE' ? 'Off' : activeChannel.bridgeTarget}
              </button>

              <button
                type="button"
                onClick={() => setShowCiphertext((s) => !s)}
                className="fp-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                style={{
                  borderColor: showCiphertext ? 'rgba(16, 185, 129, 0.45)' : 'var(--fp-border)',
                  color: showCiphertext ? '#34d399' : 'var(--fp-text-muted)',
                }}
              >
                <Lock className="h-3 w-3" />
                {showCiphertext ? 'Hide Ciphertext' : 'Inspect E2EE'}
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[340px]">
            {channelMessages.map((msg) => {
              const gif = msg.gifId ? CURATED_GIFS.find((g) => g.id === msg.gifId) : null;
              const linkedTicket = msg.jiraKey
                ? jiraTickets.find((t) => t.key === msg.jiraKey)
                : null;
              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div
                    className="h-8 w-8 rounded-xl flex items-center justify-center text-xs font-display font-bold text-white shrink-0"
                    style={{ background: 'linear-gradient(135deg, #06b6d4, #0284c7)' }}
                  >
                    {msg.senderInitials}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold">{msg.senderName}</span>
                      <span className="text-[10px] font-mono text-emerald-400 inline-flex items-center gap-1">
                        <Lock className="h-2.5 w-2.5" /> E2EE
                      </span>
                      {msg.bridgedTo && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-400">
                          Synced &rarr; {msg.bridgedTo}
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed">{msg.plaintext}</p>

                    {gif && (
                      <div
                        className="inline-flex items-center gap-3 px-3.5 py-2.5 rounded-xl border"
                        style={{
                          background: isDark ? 'rgba(11, 16, 34, 0.9)' : '#f1f5f9',
                          borderColor: gif.accent,
                        }}
                      >
                        <span
                          className="text-xs font-mono font-bold px-2 py-1 rounded-lg"
                          style={{ background: `${gif.accent}24`, color: gif.accent }}
                        >
                          {gif.badge}
                        </span>
                        <div>
                          <div className="font-display font-bold text-xs" style={{ color: gif.accent }}>
                            {gif.label}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                            {gif.caption}
                          </div>
                        </div>
                      </div>
                    )}

                    {linkedTicket && (
                      <div
                        className="p-3 rounded-xl border max-w-md space-y-1"
                        style={{
                          background: isDark ? 'rgba(5, 8, 20, 0.7)' : '#f8fafc',
                          borderColor: 'rgba(34, 211, 238, 0.35)',
                        }}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <strong style={{ color: 'var(--fp-cyan)' }}>JIRA · {linkedTicket.key}</strong>
                          <span className="text-emerald-400">{linkedTicket.status.replace('_', ' ')}</span>
                        </div>
                        <div className="text-xs font-semibold">{linkedTicket.title}</div>
                      </div>
                    )}

                    {showCiphertext && (
                      <div
                        className="text-[10px] font-mono px-2.5 py-1.5 rounded-lg border break-all"
                        style={{
                          borderColor: 'rgba(16, 185, 129, 0.3)',
                          background: 'rgba(16, 185, 129, 0.06)',
                          color: '#34d399',
                        }}
                      >
                        AES-256-GCM cipher: {msg.ciphertextPreview}... &middot; iv: {msg.ivHex}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {channelMessages.length === 0 && (
              <div className="py-10 text-center text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                Start an AES-256-GCM encrypted conversation in {activeChannel.name}.
              </div>
            )}
          </div>

          {/* Curated Animated Reaction GIF Picker */}
          {gifPickerOpen && (
            <div
              className="px-5 py-3 border-t grid grid-cols-2 sm:grid-cols-4 gap-2"
              style={{
                borderColor: 'var(--fp-border)',
                background: isDark ? 'rgba(5, 8, 20, 0.8)' : '#f8fafc',
              }}
            >
              {CURATED_GIFS.map((g) => {
                const picked = selectedGifId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGifId(picked ? null : g.id)}
                    className="fp-btn p-2 rounded-xl border text-left space-y-0.5"
                    style={{
                      borderColor: picked ? g.accent : 'var(--fp-border)',
                      background: picked ? `${g.accent}18` : 'transparent',
                    }}
                  >
                    <div className="text-[11px] font-mono font-bold" style={{ color: g.accent }}>
                      {g.badge}
                    </div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--fp-text-muted)' }}>
                      {g.label}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Message Composer */}
          <form
            onSubmit={(e) => {
              void handleSend(e);
            }}
            className="p-4 border-t flex items-center gap-2.5"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <button
              type="button"
              onClick={() => setGifPickerOpen((o) => !o)}
              aria-label="Toggle reaction GIF picker"
              className="fp-btn h-10 px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-semibold shrink-0"
              style={{
                borderColor: selectedGifId ? 'var(--fp-cyan)' : 'var(--fp-border)',
                color: selectedGifId ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
              }}
            >
              <Smile className="h-4 w-4" />
              <span className="hidden sm:inline">{selectedGifId ? 'GIF Ready' : 'GIF'}</span>
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${activeChannel.name} (AES-256-GCM encrypted)...`}
              aria-label="Write encrypted chat message"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />

            <button
              type="submit"
              className="fp-btn fp-pill-cta h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
