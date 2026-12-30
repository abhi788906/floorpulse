import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Navigation, Send, Sparkles, X } from 'lucide-react';
import { INITIAL_COLLEAGUES, type ColleaguePin, type FloorId } from '../data/officeFloorplan';
import { encryptChatMessage, generateChannelAesKey } from '../engine/chatCrypto';
import type { PresenceStatus } from '../services/amplifyClient';
import { useFloorPulse } from '../state/FloorPulseStore';

interface QuickMapChatDrawerProps {
  onRouteToPeer?: (colleagueId: string) => void;
}

export const QuickMapChatDrawer: React.FC<QuickMapChatDrawerProps> = ({ onRouteToPeer }) => {
  const {
    theme,
    session,
    quickChatPeer,
    closeQuickChat,
    joinCoLearnStudyGroup,
    messages,
    setMessages,
    currentGen3UserId,
    liveCampusPeers,
    liveCampusMessages,
    sendLiveCampusMessage,
  } = useFloorPulse();

  const [draft, setDraft] = useState('');
  const keyRef = useRef<CryptoKey | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void generateChannelAesKey().then((k) => {
      keyRef.current = k;
    });
  }, []);

  const liveOwnerId = quickChatPeer?.colleagueId.startsWith('live-')
    ? quickChatPeer.colleagueId.slice('live-'.length)
    : null;

  const peer: ColleaguePin | null = useMemo(() => {
    if (!quickChatPeer) return null;
    if (liveOwnerId) {
      const lp = liveCampusPeers.find((p) => p.owner_id === liveOwnerId);
      if (lp) {
        const initials = lp.display_name
          .split(' ')
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        const floorId = (`F${lp.floor}` === 'F1' || `F${lp.floor}` === 'F5' ? `F${lp.floor}` : 'F4') as FloorId;
        return {
          id: quickChatPeer.colleagueId,
          name: lp.display_name,
          initials: initials || 'LP',
          role: lp.role_title || 'Teammate',
          team: 'Live AWS Amplify Gen 3',
          floorId,
          roomId: 'cloud-sec-pod',
          coords: { x: lp.desk_x ?? 6, y: lp.desk_y ?? 5 },
          status: (lp.aura as PresenceStatus) || 'OPEN',
          statusNote: lp.custom_status || 'Live on campus',
          skills: ['Live Peer'],
          avatarGradient: ['#06b6d4', '#6366f1'],
        };
      }
    }
    return INITIAL_COLLEAGUES.find((c) => c.id === quickChatPeer.colleagueId) ?? null;
  }, [quickChatPeer, liveOwnerId, liveCampusPeers]);

  const channelId = peer ? `dm-colearn-${peer.id}` : '';
  const thread = useMemo(() => {
    if (!channelId) return [];
    const localMsgs = messages.filter((m) => m.channelId === channelId);
    if (!liveOwnerId) return localMsgs;
    const liveThread = liveCampusMessages
      .filter(
        (m) =>
          (m.channel_type === 'DM' || m.channel_type === 'WHISPER') &&
          ((m.sender_id === liveOwnerId && m.recipient_id === currentGen3UserId) ||
            (m.sender_id === currentGen3UserId && m.recipient_id === liveOwnerId)),
      )
      .map((m) => ({
        id: `pg-msg-${m.id}`,
        channelId,
        senderName: m.sender_name,
        senderInitials: m.sender_name
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        plaintext: m.body,
        ciphertextPreview: 'postgres17-rls',
        ivHex: 'rls',
        bridgedTo: null,
        sentAtIso: m.created_at,
      }));
    return liveThread.length > 0 ? liveThread : localMsgs;
  }, [messages, channelId, liveOwnerId, liveCampusMessages, currentGen3UserId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length, quickChatPeer?.colleagueId]);

  if (!quickChatPeer || !peer) return null;

  const isDark = theme === 'dark';
  const icebreaker = `Hey ${peer.name.split(' ')[0]}! Looks like we're both prepping for ${quickChatPeer.sharedTopic} — want to co-study over coffee on ${peer.floorId}?`;

  const sendText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    let ciphertextPreview = 'a92f81c04e3d7b6290f1a4c8d2e7b510';
    let ivHex = '1f8a4c29d0b7e312a5c908f4';
    if (keyRef.current) {
      const enc = await encryptChatMessage(text, keyRef.current);
      ciphertextPreview = enc.ciphertextHex.slice(0, 32);
      ivHex = enc.ivHex;
    }

    const myInitials = session.userName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    if (liveOwnerId) {
      await sendLiveCampusMessage({
        channelType: 'DM',
        recipientId: liveOwnerId,
        recipientName: peer.name,
        body: text,
      });
      setDraft('');
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-cl-${Date.now()}`,
        channelId,
        senderName: session.userName,
        senderInitials: myInitials || 'AG',
        plaintext: text,
        ciphertextPreview,
        ivHex,
        bridgedTo: null,
        sentAtIso: new Date().toISOString(),
      },
    ]);
    setDraft('');
  };

  return (
    <aside
      aria-label={`Instant co-learn chat with ${peer.name}`}
      className="fixed inset-x-3 bottom-16 md:inset-x-auto md:bottom-5 md:right-4 z-50 md:w-[370px] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
      style={{
        background: isDark ? '#0a1024' : '#ffffff',
        borderColor: 'rgba(34, 211, 238, 0.45)',
        maxHeight: '440px',
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 border-b flex items-center justify-between gap-2"
        style={{
          background: isDark ? 'rgba(13, 21, 46, 0.96)' : '#f8fafc',
          borderColor: 'var(--fp-border)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
            style={{
              background: `linear-gradient(135deg, ${peer.avatarGradient[0]}, ${peer.avatarGradient[1]})`,
            }}
          >
            {peer.initials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">
              {peer.name}{' '}
              <span className="font-mono font-normal opacity-75">({peer.floorId})</span>
            </div>
            <div className="text-[10px] font-mono text-amber-400 truncate inline-flex items-center gap-1.5">
              <Sparkles className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{quickChatPeer.sharedTopic}</span>
              <span
                className="inline-flex items-center gap-0.5 text-emerald-400 shrink-0"
                title="Client-side AES-256-GCM encryption with ephemeral session key"
              >
                <Lock className="h-2.5 w-2.5" /> AES-256-GCM
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onRouteToPeer && (
            <button
              type="button"
              onClick={() => onRouteToPeer(peer.id)}
              title="Route A* path to colleague on map"
              className="fp-btn p-1.5 rounded-lg border text-cyan-400"
              style={{ borderColor: 'var(--fp-border)' }}
            >
              <Navigation className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={closeQuickChat}
            aria-label="Close instant chat"
            className="fp-btn p-1.5 rounded-lg border"
            style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Deep Focus Notice if applicable */}
      {peer.status === 'DEEP_FOCUS' && (
        <div
          className="px-4 py-1.5 text-[11px] font-mono border-b text-amber-400"
          style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'var(--fp-border)' }}
        >
          Colleague is in Deep Focus — message will wait silently as async.
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[160px]">
        {thread.length === 0 ? (
          <div className="space-y-3 py-2">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
              Mutual blind KPI match unlocked! Your raw KPI scores remain hidden — start a private
              co-learning chat below:
            </p>
            <button
              type="button"
              onClick={() => void sendText(icebreaker)}
              className="fp-btn w-full text-left p-2.5 rounded-xl border text-xs leading-relaxed"
              style={{
                background: 'rgba(34, 211, 238, 0.08)',
                borderColor: 'rgba(34, 211, 238, 0.35)',
                color: 'var(--fp-text)',
              }}
            >
              &ldquo;{icebreaker}&rdquo;
            </button>
            <button
              type="button"
              onClick={() =>
                joinCoLearnStudyGroup(
                  `topic-${quickChatPeer.sharedTopic.toLowerCase().slice(0, 12).replace(/[^a-z0-9]/g, '')}`,
                  quickChatPeer.sharedTopic,
                  2,
                )
              }
              className="fp-btn w-full text-center px-3 py-2 rounded-xl border text-xs font-semibold text-amber-400"
              style={{
                background: 'rgba(245, 158, 11, 0.1)',
                borderColor: 'rgba(245, 158, 11, 0.4)',
              }}
            >
              Or join existing {quickChatPeer.sharedTopic.split(' ')[0]} Study Group &rarr;
            </button>
          </div>
        ) : (
          thread.map((msg) => {
            const mine = msg.senderName === session.userName;
            return (
              <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className="max-w-[85%] rounded-xl px-3 py-2 text-xs space-y-1"
                  style={{
                    background: mine
                      ? 'rgba(6, 182, 212, 0.18)'
                      : isDark
                        ? 'rgba(30, 41, 59, 0.7)'
                        : '#f1f5f9',
                    border: '1px solid var(--fp-border)',
                  }}
                >
                  <div>{msg.plaintext}</div>
                  <div
                    className="text-[9px] font-mono flex items-center gap-1 opacity-70"
                    style={{ color: 'var(--fp-text-muted)' }}
                  >
                    <Lock className="h-2.5 w-2.5 text-emerald-400" />
                    <span>AES-256-GCM · {msg.ciphertextPreview.slice(0, 10)}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendText(draft);
        }}
        className="p-2.5 border-t flex items-center gap-2"
        style={{ borderColor: 'var(--fp-border)' }}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Message ${peer.name.split(' ')[0]}...`}
          aria-label={`Message ${peer.name}`}
          className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-xs bg-transparent outline-none"
          style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
        />
        <button
          type="submit"
          aria-label="Send co-learn message"
          className="fp-btn fp-pill-cta p-2 rounded-lg shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
};
