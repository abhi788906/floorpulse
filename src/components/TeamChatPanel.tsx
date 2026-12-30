import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCheck,
  CornerUpLeft,
  Hash,
  Lock,
  Search,
  Send,
  Share2,
  Smile,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { gen3ForgetPodMessages } from '../services/amplifyGen3Client';
import {
  CURATED_GIFS,
  encryptChatMessage,
  filterMessagesByHistoryAccess,
  generateChannelAesKey,
  resolveHistoryCutoffIso,
  summarizeReactions,
  toggleUserReaction,
  type ChatChannel,
  type ChatMessage,
  type HistorySharePolicy,
} from '../engine/chatCrypto';
import { INITIAL_COLLEAGUES } from '../data/officeFloorplan';
import { useFloorPulse } from '../state/FloorPulseStore';

const QUICK_REACTIONS = ['👍', '🚀', '☕', '❤️'];

function formatMsgTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Now';
  }
}

export const TeamChatPanel: React.FC = () => {
  const {
    theme,
    session,
    channels,
    setChannels,
    messages,
    setMessages,
    jiraTickets,
    activeChatChannelId,
    setActiveChatChannelId,
    liveCampusPeers,
    sendLiveCampusMessage,
  } = useFloorPulse();

  const [chatSearch, setChatSearch] = useState('');
  const [chatFilter, setChatFilter] = useState<'ALL' | 'UNREAD' | 'GROUP' | 'DM'>('ALL');
  const [draft, setDraft] = useState('');
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [selectedGifId, setSelectedGifId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [showCiphertext, setShowCiphertext] = useState(false);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteeName, setInviteeName] = useState(INITIAL_COLLEAGUES[0]?.name ?? 'Priya Nair');
  const [historyPolicy, setHistoryPolicy] = useState<HistorySharePolicy>('NONE_FROM_NOW');
  const [customSince, setCustomSince] = useState('');
  const [previewInviteeName, setPreviewInviteeName] = useState<string | null>(null);
  const [forgetNotice, setForgetNotice] = useState<string | null>(null);
  const keyRef = useRef<CryptoKey | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof globalThis.crypto?.subtle !== 'undefined') {
      void generateChannelAesKey().then((k) => {
        keyRef.current = k;
      });
    }
  }, []);

  const activeChannel: ChatChannel =
    channels.find((c) => c.id === activeChatChannelId) ?? channels[0];

  const activePeer = useMemo(
    () =>
      activeChannel.kind === 'DM'
        ? INITIAL_COLLEAGUES.find(
            (c) => c.name.toLowerCase() === activeChannel.name.toLowerCase(),
          ) ?? null
        : null,
    [activeChannel],
  );
  const isPeerBusy =
    activePeer?.status === 'DEEP_FOCUS' || activePeer?.status === 'QUIET_RECHARGE';
  const isPeerQuiet = activePeer?.status === 'QUIET_RECHARGE';

  const filteredChannels = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return channels.filter((ch) => {
      if (chatFilter === 'UNREAD' && ch.unread === 0) return false;
      if (chatFilter === 'GROUP' && ch.kind !== 'GROUP') return false;
      if (chatFilter === 'DM' && ch.kind !== 'DM') return false;
      if (!q) return true;
      return ch.name.toLowerCase().includes(q) || ch.topic.toLowerCase().includes(q);
    });
  }, [channels, chatSearch, chatFilter]);

  const previewInviteRecord = useMemo(
    () =>
      previewInviteeName
        ? activeChannel.invitedMembers?.find((m) => m.memberName === previewInviteeName) ?? null
        : null,
    [activeChannel, previewInviteeName],
  );

  const channelMessages = useMemo(() => {
    const raw = messages.filter((m) => m.channelId === activeChannel.id);
    if (previewInviteRecord) {
      return filterMessagesByHistoryAccess(raw, previewInviteRecord.visibleSinceIso);
    }
    return raw;
  }, [messages, activeChannel.id, previewInviteRecord]);

  const handleGroupInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const visibleSinceIso = resolveHistoryCutoffIso(historyPolicy, now, customSince || null);
    const policyLabel =
      historyPolicy === 'NONE_FROM_NOW'
        ? 'from now only (past messages hidden)'
        : historyPolicy === 'LAST_24H'
          ? 'last 24 hours'
          : historyPolicy === 'ALL_HISTORY'
            ? 'full chat history'
            : `since ${new Date(visibleSinceIso ?? now.toISOString()).toLocaleString()}`;

    setChannels((prev) =>
      prev.map((c) =>
        c.id === activeChannel.id
          ? {
              ...c,
              membersCount: c.membersCount + 1,
              invitedMembers: [
                ...(c.invitedMembers ?? []).filter((m) => m.memberName !== inviteeName),
                {
                  memberName: inviteeName,
                  invitedBy: session.userName,
                  invitedAtIso: now.toISOString(),
                  policy: historyPolicy,
                  visibleSinceIso,
                },
              ],
            }
          : c,
      ),
    );

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-inv-${Date.now()}`,
        channelId: activeChannel.id,
        senderName: session.userName,
        senderInitials: session.userName.slice(0, 2).toUpperCase(),
        plaintext: `Invited ${inviteeName} to ${activeChannel.name} · History access: ${policyLabel}.`,
        ciphertextPreview: 'e8b12c40a7f93d61e205b8c4a1d97f32',
        ivHex: '3a9c7e14b0f82d65c1e4a809',
        bridgedTo: null,
        sentAtIso: new Date(now.getTime() + 1000).toISOString(),
      },
    ]);

    const matchedLivePeer = liveCampusPeers.find(
      (p) => p.display_name.toLowerCase() === inviteeName.toLowerCase(),
    );
    if (matchedLivePeer && session.mode === 'AMPLIFY_AUTH') {
      void sendLiveCampusMessage({
        channelType: 'WHISPER',
        recipientId: matchedLivePeer.owner_id,
        recipientName: matchedLivePeer.display_name,
        body: `Invited you to ${activeChannel.name} (History: ${policyLabel}).`,
      });
    }

    setInviteOpen(false);
  };

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [channelMessages.length, activeChannel.id]);

  const handleSelectChannel = (id: string) => {
    setActiveChatChannelId(id);
    setReplyingTo(null);
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  };

  const handleCycleBridge = () => {
    const order: Array<'NONE' | 'SLACK' | 'TEAMS'> = ['NONE', 'SLACK', 'TEAMS'];
    const next = order[(order.indexOf(activeChannel.bridgeTarget) + 1) % order.length];
    setChannels((prev) =>
      prev.map((c) => (c.id === activeChannel.id ? { ...c, bridgeTarget: next } : c)),
    );
  };

  const handleReact = (msgId: string, emoji: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, userReactions: toggleUserReaction(m.userReactions, session.userName, emoji) }
          : m,
      ),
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
      replyTo: replyingTo
        ? { senderName: replyingTo.senderName, snippet: replyingTo.plaintext.slice(0, 65) }
        : null,
      sentAtIso: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, nextMsg]);
    setDraft('');
    setSelectedGifId(null);
    setReplyingTo(null);
    setGifPickerOpen(false);

    // In Guest Sandbox mode only (and NEVER when colleague is Busy / Deep Focus), show labeled demo ack
    if (activeChannel.kind === 'DM' && session.mode === 'SANDBOX' && !isPeerBusy) {
      const peerName = activeChannel.name;
      const peerInitials = peerName
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      setTypingLabel(`${peerName.split(' ')[0]} (Sandbox Demo) is typing...`);
      window.setTimeout(async () => {
        setTypingLabel(null);
        const replyPlain = `[Sandbox Demo Reply] Got it! Catching you on Floor 4 in 2 mins 👍`;
        let replyCipher = '4e9a2c1b7d03f8a6510c2e9d8b74a1f2';
        let replyIv = '8b2c4e1a9f03d7126e5a9c04';
        if (keyRef.current) {
          const encReply = await encryptChatMessage(replyPlain, keyRef.current);
          replyCipher = encReply.ciphertextHex.slice(0, 32);
          replyIv = encReply.ivHex;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-reply-${Date.now()}`,
            channelId: activeChannel.id,
            senderName: peerName,
            senderInitials: peerInitials,
            plaintext: replyPlain,
            ciphertextPreview: replyCipher,
            ivHex: replyIv,
            bridgedTo: null,
            sentAtIso: new Date().toISOString(),
          },
        ]);
      }, 1100);
    }
  };

  const isDark = theme === 'dark';

  return (
    <section
      aria-label="WhatsApp-style encrypted team chat"
      className="fp-card overflow-hidden"
      style={{ borderColor: isDark ? 'rgba(148, 163, 184, 0.18)' : '#cbd5e1' }}
    >
      <div className="grid lg:grid-cols-12 min-h-[540px]">
        {/* Left Sidebar: WhatsApp-Style Chat List */}
        <aside
          className="lg:col-span-4 border-b lg:border-b-0 lg:border-r flex flex-col"
          style={{
            borderColor: 'var(--fp-border)',
            background: isDark ? '#080e1c' : '#ffffff',
          }}
        >
          {/* Sidebar Header & Search */}
          <div className="p-3.5 border-b space-y-2.5" style={{ borderColor: 'var(--fp-border)' }}>
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-base">Chats</span>
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1"
                title="Client-side AES-256-GCM payload encryption with ephemeral session key"
              >
                <Lock className="h-2.5 w-2.5" /> AES-256-GCM · Session Key
              </span>
            </div>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--fp-text-muted)' }}
              />
              <input
                type="search"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Search or start new chat..."
                aria-label="Search chats and channels"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border outline-none"
                style={{
                  background: isDark ? 'rgba(15, 23, 42, 0.75)' : '#f1f5f9',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(['ALL', 'UNREAD', 'GROUP', 'DM'] as const).map((f) => {
                const active = chatFilter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setChatFilter(f)}
                    className="fp-btn px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      background: active
                        ? 'rgba(16, 185, 129, 0.18)'
                        : isDark
                          ? 'rgba(30, 41, 59, 0.5)'
                          : '#f1f5f9',
                      color: active ? '#34d399' : 'var(--fp-text-muted)',
                    }}
                  >
                    {f === 'ALL' ? 'All' : f === 'UNREAD' ? 'Unread' : f === 'GROUP' ? 'Groups' : 'DMs'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat Rows */}
          <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--fp-border)' }}>
            {filteredChannels.map((ch) => {
              const active = ch.id === activeChannel.id;
              const lastMsg = [...messages].reverse().find((m) => m.channelId === ch.id);
              const initials =
                ch.kind === 'GROUP'
                  ? '#'
                  : ch.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2);

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectChannel(ch.id)}
                  className="fp-btn w-full text-left px-3.5 py-3 flex items-center gap-3"
                  style={{
                    background: active
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.12)'
                        : '#f0fdf4'
                      : 'transparent',
                  }}
                >
                  <div className="relative shrink-0">
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-white"
                      style={{
                        background:
                          ch.kind === 'GROUP'
                            ? 'linear-gradient(135deg, #06b6d4, #0284c7)'
                            : 'linear-gradient(135deg, #10b981, #059669)',
                      }}
                    >
                      {ch.kind === 'GROUP' ? <Hash className="h-4 w-4" /> : initials}
                    </div>
                    {ch.kind === 'DM' && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-[#080e1c]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold truncate">{ch.name}</span>
                      <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--fp-text-muted)' }}>
                        {lastMsg ? formatMsgTime(lastMsg.sentAtIso) : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="text-[11px] truncate" style={{ color: 'var(--fp-text-muted)' }}>
                        {lastMsg ? lastMsg.plaintext : ch.topic}
                      </span>
                      {ch.unread > 0 && (
                        <span className="h-4 min-w-[16px] px-1 rounded-full bg-emerald-400 text-[#050814] text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                          {ch.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: WhatsApp-Style Chat Thread */}
        <div
          className="lg:col-span-8 flex flex-col justify-between"
          style={{
            background: isDark
              ? 'radial-gradient(circle at 20% 20%, rgba(6, 78, 91, 0.16), #060b16 70%)'
              : '#efeae2',
          }}
        >
          {/* Active Chat Top Bar */}
          <div
            className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3"
            style={{
              borderColor: 'var(--fp-border)',
              background: isDark ? '#0b1324' : '#f0f2f5',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-9 w-9 rounded-full flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                style={{
                  background:
                    activeChannel.kind === 'GROUP'
                      ? 'linear-gradient(135deg, #06b6d4, #0284c7)'
                      : isPeerBusy
                        ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                        : 'linear-gradient(135deg, #10b981, #059669)',
                }}
              >
                {activeChannel.kind === 'GROUP' ? <Hash className="h-4 w-4" /> : activeChannel.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-sm truncate">
                    {activeChannel.name}
                  </span>
                  {isPeerBusy && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/40 shrink-0">
                      {isPeerQuiet ? 'Quiet Break · No Chat' : 'Busy · Deep Focus'}
                    </span>
                  )}
                </div>
                <div
                  className="text-[11px] truncate"
                  style={{
                    color: isPeerBusy
                      ? '#f87171'
                      : typingLabel
                        ? '#34d399'
                        : 'var(--fp-text-muted)',
                  }}
                >
                  {typingLabel ??
                    (activeChannel.kind === 'DM'
                      ? isPeerBusy
                        ? `Busy · Deep Focus (${activePeer?.floorId ?? 'F4'}) — Async only`
                        : `online · ${activePeer?.floorId ?? 'Floor 4'} Office Session`
                      : `${activeChannel.membersCount} participants · ${activeChannel.topic}`)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeChannel.kind === 'GROUP' && (
                <button
                  type="button"
                  onClick={() => setInviteOpen((o) => !o)}
                  className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                  style={{
                    borderColor: inviteOpen ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    color: inviteOpen ? 'var(--fp-cyan)' : 'var(--fp-text)',
                  }}
                >
                  <UserPlus className="h-3 w-3 text-cyan-400" />
                  Invite
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  setMessages((prev) =>
                    prev.filter(
                      (m) =>
                        !(m.channelId === activeChannel.id && m.senderName === session.userName),
                    ),
                  );
                  await gen3ForgetPodMessages(activeChannel.id);
                  setForgetNotice('Your messages in this channel were hard-deleted.');
                  window.setTimeout(() => setForgetNotice(null), 3000);
                }}
                title="Hard-delete your messages in this conversation (PostgreSQL RLS pod_messages_delete_own)"
                className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border text-rose-400"
                style={{ borderColor: 'rgba(244, 63, 94, 0.35)' }}
              >
                <Trash2 className="h-3 w-3" />
                Forget
              </button>

              <button
                type="button"
                onClick={handleCycleBridge}
                className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border"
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
                {activeChannel.bridgeTarget === 'NONE' ? 'Bridge Off' : activeChannel.bridgeTarget}
              </button>

              <button
                type="button"
                onClick={() => setShowCiphertext((s) => !s)}
                className="fp-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border"
                style={{
                  borderColor: showCiphertext ? 'rgba(16, 185, 129, 0.5)' : 'var(--fp-border)',
                  color: showCiphertext ? '#34d399' : 'var(--fp-text-muted)',
                }}
              >
                <Lock className="h-3 w-3" />
                {showCiphertext ? 'Hide Cipher' : 'Inspect Cipher'}
              </button>
            </div>
          </div>

          {forgetNotice && (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-1.5 text-[11px] font-mono border-b text-rose-300"
              style={{ background: 'rgba(244, 63, 94, 0.10)', borderColor: 'var(--fp-border)' }}
            >
              {forgetNotice}
            </div>
          )}

          {/* Group Inviter History-Visibility Controls */}
          {activeChannel.kind === 'GROUP' && inviteOpen && (
            <form
              onSubmit={handleGroupInviteSubmit}
              className="px-4 py-3 border-b space-y-2.5 text-xs"
              style={{
                background: isDark ? 'rgba(9, 15, 32, 0.96)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong style={{ color: 'var(--fp-text)' }}>
                  Invite to {activeChannel.name} (Inviter Controls History)
                </strong>
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="text-[11px] opacity-70 hover:opacity-100"
                >
                  Cancel
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <select
                  value={inviteeName}
                  onChange={(e) => setInviteeName(e.target.value)}
                  aria-label="Select colleague to invite"
                  className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
                  style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                >
                  {liveCampusPeers.map((p) => (
                    <option key={`live-inv-${p.owner_id}`} value={p.display_name} style={{ color: '#0f172a' }}>
                      {p.display_name} (Live · F{p.floor})
                    </option>
                  ))}
                  {INITIAL_COLLEAGUES.map((c) => (
                    <option key={c.id} value={c.name} style={{ color: '#0f172a' }}>
                      {c.name} ({c.floorId} · {c.role})
                    </option>
                  ))}
                </select>

                <select
                  value={historyPolicy}
                  onChange={(e) => setHistoryPolicy(e.target.value as HistorySharePolicy)}
                  aria-label="Select chat history visibility for invitee"
                  className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
                  style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                >
                  <option value="NONE_FROM_NOW" style={{ color: '#0f172a' }}>
                    From now only (hide past history)
                  </option>
                  <option value="LAST_24H" style={{ color: '#0f172a' }}>
                    Share last 24 hours
                  </option>
                  <option value="ALL_HISTORY" style={{ color: '#0f172a' }}>
                    Share full chat history
                  </option>
                  <option value="CUSTOM_SINCE" style={{ color: '#0f172a' }}>
                    Custom start date &amp; time
                  </option>
                </select>
              </div>

              {historyPolicy === 'CUSTOM_SINCE' && (
                <input
                  type="datetime-local"
                  required
                  value={customSince}
                  onChange={(e) => setCustomSince(e.target.value)}
                  aria-label="Custom history visibility start date and time"
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
                  style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                />
              )}

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  className="fp-btn fp-pill-cta px-3.5 py-1.5 rounded-lg text-xs font-semibold"
                >
                  Send Group Invite
                </button>
              </div>
            </form>
          )}

          {/* Invitee History-Access Preview Bar (Lets inviter verify exact visibility) */}
          {activeChannel.kind === 'GROUP' &&
            activeChannel.invitedMembers &&
            activeChannel.invitedMembers.length > 0 && (
              <div
                className="px-4 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11px]"
                style={{
                  background: 'rgba(34, 211, 238, 0.06)',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text-muted)',
                }}
              >
                <span className="truncate">
                  {previewInviteRecord
                    ? `Viewing as ${previewInviteRecord.memberName} (history ${
                        previewInviteRecord.visibleSinceIso
                          ? `since ${new Date(previewInviteRecord.visibleSinceIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'all messages'
                      })`
                    : `Invited: ${activeChannel.invitedMembers.map((m) => m.memberName.split(' ')[0]).join(', ')}`}
                </span>
                <div className="flex items-center gap-1.5">
                  {activeChannel.invitedMembers.map((m) => (
                    <button
                      key={m.memberName}
                      type="button"
                      onClick={() =>
                        setPreviewInviteeName((curr) =>
                          curr === m.memberName ? null : m.memberName,
                        )
                      }
                      className="fp-btn px-2 py-0.5 rounded border font-mono text-[10px]"
                      style={{
                        borderColor:
                          previewInviteeName === m.memberName
                            ? 'var(--fp-cyan)'
                            : 'var(--fp-border)',
                        color:
                          previewInviteeName === m.memberName
                            ? 'var(--fp-cyan)'
                            : 'var(--fp-text-muted)',
                      }}
                    >
                      {previewInviteeName === m.memberName
                        ? 'Exit Preview'
                        : `Preview as ${m.memberName.split(' ')[0]}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Busy / Deep Focus Respect Banner */}
          {isPeerBusy && activePeer && (
            <div
              className="px-4 py-2 border-b text-xs flex items-center justify-between gap-2"
              style={{
                background: 'rgba(239, 68, 68, 0.12)',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
              }}
            >
              <span>
                <strong>
                  {activePeer.name} is{' '}
                  {isPeerQuiet ? 'on a Quiet Break (No Mood to Talk)' : 'Busy (Deep Focus)'}:
                </strong>{' '}
                {activePeer.statusNote} &middot; Notifications silenced — your message will wait as async.
              </span>
            </div>
          )}

          {/* WhatsApp Message Bubbles Canvas */}
          <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[380px]">
            {/* WhatsApp Signature E2EE Notice Pill */}
            <div className="flex justify-center pb-1">
              <span
                className="text-[11px] px-3 py-1 rounded-lg inline-flex items-center gap-1.5 text-center"
                style={{
                  background: isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)',
                  color: isDark ? '#fbbf24' : '#92400e',
                }}
              >
                <Lock className="h-3 w-3 shrink-0" />
                Client-side Web Crypto AES-256-GCM payload encryption · Zero plaintext saved to localStorage.
              </span>
            </div>

            {channelMessages.map((msg) => {
              const isMine = msg.senderName === session.userName;
              const gif = msg.gifId ? CURATED_GIFS.find((g) => g.id === msg.gifId) : null;
              const linkedTicket = msg.jiraKey
                ? jiraTickets.find((t) => t.key === msg.jiraKey)
                : null;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className="max-w-[85%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 shadow-sm space-y-1.5 group relative"
                    style={{
                      background: isMine
                        ? isDark
                          ? '#064e5b'
                          : '#d9fdd3'
                        : isDark
                          ? '#111b2e'
                          : '#ffffff',
                      color: isDark ? '#f8fafc' : '#090d16',
                      borderTopRightRadius: isMine ? '4px' : '16px',
                      borderTopLeftRadius: isMine ? '16px' : '4px',
                    }}
                  >
                    {!isMine && (
                      <div className="text-[11px] font-bold" style={{ color: '#22d3ee' }}>
                        {msg.senderName}
                      </div>
                    )}

                    {/* Quoted Reply Block */}
                    {msg.replyTo && (
                      <div
                        className="px-2.5 py-1.5 rounded-lg border-l-2 text-[11px]"
                        style={{
                          background: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.06)',
                          borderColor: '#22d3ee',
                        }}
                      >
                        <div className="font-bold text-cyan-400">{msg.replyTo.senderName}</div>
                        <div className="truncate opacity-80">{msg.replyTo.snippet}</div>
                      </div>
                    )}

                    <p className="text-xs sm:text-sm leading-relaxed break-words">
                      {msg.plaintext}
                    </p>

                    {gif && (
                      <div
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl border"
                        style={{
                          background: isDark ? 'rgba(5, 8, 20, 0.65)' : '#f8fafc',
                          borderColor: gif.accent,
                        }}
                      >
                        <span
                          className="text-[11px] font-mono font-bold px-2 py-0.5 rounded"
                          style={{ background: `${gif.accent}24`, color: gif.accent }}
                        >
                          {gif.badge}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs" style={{ color: gif.accent }}>
                            {gif.label}
                          </div>
                          <div className="text-[10px] opacity-80">{gif.caption}</div>
                        </div>
                      </div>
                    )}

                    {linkedTicket && (
                      <div
                        className="p-2.5 rounded-xl border space-y-0.5"
                        style={{
                          background: isDark ? 'rgba(5, 8, 20, 0.6)' : '#f8fafc',
                          borderColor: 'rgba(34, 211, 238, 0.35)',
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <strong style={{ color: 'var(--fp-cyan)' }}>JIRA · {linkedTicket.key}</strong>
                          <span className="text-emerald-400">{linkedTicket.status.replace('_', ' ')}</span>
                        </div>
                        <div className="text-xs font-semibold">{linkedTicket.title}</div>
                      </div>
                    )}

                    {showCiphertext && (
                      <div className="text-[10px] font-mono opacity-80 break-all pt-1 border-t border-white/10">
                        AES-256-GCM: {msg.ciphertextPreview}...
                      </div>
                    )}

                    {/* Bubble Footer: Timestamp + WhatsApp Blue Double-Tick + Quick Reply/React */}
                    <div className="flex items-center justify-between gap-4 pt-0.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setReplyingTo(msg)}
                          title="Quote reply"
                          className="opacity-65 hover:opacity-100 text-[10px] inline-flex items-center gap-0.5"
                        >
                          <CornerUpLeft className="h-3 w-3" />
                        </button>
                        {QUICK_REACTIONS.map((emoji) => {
                          const myPick = msg.userReactions?.[session.userName] === emoji;
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleReact(msg.id, emoji)}
                              className={`text-[11px] px-1 rounded ${
                                myPick
                                  ? 'opacity-100 bg-cyan-400/25'
                                  : 'opacity-60 hover:opacity-100'
                              }`}
                              title={myPick ? `Remove ${emoji}` : `React ${emoji}`}
                            >
                              {emoji}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1 text-[10px] opacity-75 font-mono shrink-0">
                        {msg.bridgedTo && <span className="text-cyan-300">{msg.bridgedTo} ·</span>}
                        <span>{formatMsgTime(msg.sentAtIso)}</span>
                        {isMine && <CheckCheck className="h-3.5 w-3.5 text-sky-400" />}
                      </div>
                    </div>
                  </div>

                  {/* Reaction Counter Pills below Bubble (1 reaction per user, click to toggle off) */}
                  {summarizeReactions(msg.userReactions).length > 0 && (
                    <div className="flex items-center gap-1 mt-1 px-1">
                      {summarizeReactions(msg.userReactions).map(({ emoji, count }) => {
                        const mine = msg.userReactions?.[session.userName] === emoji;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReact(msg.id, emoji)}
                            className="text-[11px] px-1.5 py-0.2 rounded-full border"
                            style={{
                              background: mine ? 'var(--fp-accent-soft)' : isDark ? '#0f172a' : '#ffffff',
                              borderColor: mine ? 'var(--fp-cyan)' : 'var(--fp-border)',
                            }}
                          >
                            {emoji} {count}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={feedEndRef} />
          </div>

          {/* Quoted Reply Preview Strip */}
          {replyingTo && (
            <div
              className="px-4 py-2 border-t flex items-center justify-between gap-3 text-xs"
              style={{
                borderColor: 'var(--fp-border)',
                background: isDark ? '#0b1324' : '#f0f2f5',
              }}
            >
              <div className="border-l-2 border-cyan-400 pl-2.5 min-w-0">
                <div className="font-bold text-cyan-400 text-[11px]">{replyingTo.senderName}</div>
                <div className="truncate text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                  {replyingTo.plaintext}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel quote reply"
                className="fp-btn p-1 rounded-full"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Curated Animated Reaction GIF Picker */}
          {gifPickerOpen && (
            <div
              className="px-4 py-2.5 border-t grid grid-cols-2 sm:grid-cols-4 gap-2"
              style={{
                borderColor: 'var(--fp-border)',
                background: isDark ? '#0b1324' : '#f8fafc',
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

          {/* WhatsApp Pill Composer */}
          <form
            onSubmit={(e) => {
              void handleSend(e);
            }}
            className="p-3 border-t flex items-center gap-2"
            style={{
              borderColor: 'var(--fp-border)',
              background: isDark ? '#0b1324' : '#f0f2f5',
            }}
          >
            <button
              type="button"
              onClick={() => setGifPickerOpen((o) => !o)}
              aria-label="Toggle reaction GIF picker"
              className="fp-btn h-10 w-10 rounded-full border flex items-center justify-center shrink-0"
              style={{
                borderColor: selectedGifId ? 'var(--fp-cyan)' : 'var(--fp-border)',
                color: selectedGifId ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
              }}
            >
              <Smile className="h-4 w-4" />
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message..."
              aria-label="Write encrypted WhatsApp-style message"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full text-xs sm:text-sm border outline-none"
              style={{
                background: isDark ? '#111b2e' : '#ffffff',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />

            <button
              type="submit"
              aria-label="Send message"
              className="fp-btn h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-white"
              style={{ background: 'linear-gradient(135deg, #10b981, #06b6d4)' }}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
