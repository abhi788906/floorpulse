import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  Bell,
  BookOpen,
  Bot,
  Building2,
  Car,
  CheckCircle2,
  Coffee,
  Cookie,
  Flag,
  Footprints,
  Keyboard,
  Layers,
  MapPin,
  MessageSquare,
  Navigation,
  Palette,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  StickyNote,
  WifiOff,
  X,
} from 'lucide-react';
import {
  computeActiveGameQuests,
  computeFacingDirection,
  findNearbyColleagues,
  GAME_EMOTES,
  getProximityDockSummary,
  parseGameChatCommand,
  pickNearbyColleagueReply,
  type AvatarFacing,
  type GameEmote,
  type ProximityLogEntry,
  type SpeechBubbleState,
} from '../engine/gameHud';
import {
  askReceptionGuideNpc,
  AVATAR_OUTFIT_COLORS,
  COMPANION_CATALOG,
  computeCollectiveAchievements,
  computeCompanionStage,
  COOPERATIVE_GUILDS,
  searchKnowledgeLibrary,
  type CompanionSpecies,
} from '../engine/workplaceRpg';
import {
  computeTeamPlantStage,
  createDeskStickyNote,
  createHelpFlag,
  createSilentKnock,
  findAvailableHelpers,
  formatHelpFlagRemaining,
  getActiveNotesForColleague,
  isHelpFlagActive,
  type DeskStickyNote,
  type EphemeralHelpFlag,
  type SilentKnock,
} from '../engine/mapUtility';
import {
  buildOfficeGrid,
  CAMPUS_FLOORS,
  ELEVATOR_POINT,
  getRoomsForFloor,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_COLLEAGUES,
  OFFICE_ROOMS,
  type ColleaguePin,
  type FloorId,
  type GridPoint,
} from '../data/officeFloorplan';
import {
  findShortestPath,
  isWalkable,
  resolveBeaconCoords,
  stepWalkableMove,
  type WalkDirection,
} from '../engine/pathfinding';
import type { PresenceStatus } from '../services/amplifyClient';
import { useFloorPulse } from '../state/FloorPulseStore';
import { QuickMapChatDrawer } from './QuickMapChatDrawer';

const TILE_PX = 36;
const SVG_W = GRID_COLS * TILE_PX;
const SVG_H = GRID_ROWS * TILE_PX;
const USER_HOME_FLOOR: FloorId = 'F4';

const STATUS_META: Record<
  PresenceStatus,
  { label: string; color: string; bg: string; ring: string }
> = {
  OPEN: {
    label: 'Open to Chat',
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.14)',
    ring: '#22d3ee',
  },
  DEEP_FOCUS: {
    label: 'Deep Focus',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    ring: '#ef4444',
  },
  QUIET_RECHARGE: {
    label: 'Quiet Break · No Chat',
    color: '#a78bfa',
    bg: 'rgba(167, 139, 250, 0.16)',
    ring: '#a78bfa',
  },
  COFFEE: {
    label: 'Coffee Gupshup',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    ring: '#38bdf8',
  },
  TREATS: {
    label: 'Pantry Sweets',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    ring: '#f59e0b',
  },
  CARPOOL: {
    label: 'Carpool Ready',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.16)',
    ring: '#10b981',
  },
  INVISIBLE: {
    label: 'Invisible (Hidden from Map)',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    ring: '#94a3b8',
  },
  LOGGED_OUT: {
    label: 'Logged Out · Fades in 3m',
    color: '#64748b',
    bg: 'rgba(100, 116, 139, 0.16)',
    ring: '#64748b',
  },
  OFF_CAMPUS: {
    label: 'Off Campus',
    color: '#64748b',
    bg: 'rgba(100, 116, 139, 0.14)',
    ring: '#64748b',
  },
};

const FILTER_OPTIONS: Array<{ id: 'ALL' | PresenceStatus; label: string }> = [
  { id: 'ALL', label: 'All Campus' },
  { id: 'OPEN', label: 'Open' },
  { id: 'COFFEE', label: 'Coffee' },
  { id: 'TREATS', label: 'Sweets' },
  { id: 'CARPOOL', label: 'Carpool' },
  { id: 'INVISIBLE', label: 'Invisible (Hide Me)' },
];

const HAIR_COLORS = ['#0f172a', '#292524', '#1e293b', '#451a03', '#1c1917', '#334155'];

const PottedPlant: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`} className="pointer-events-none">
    <ellipse cx="0" cy="7" rx="8.5" ry="4.5" fill="rgba(0,0,0,0.28)" />
    <rect x="-5.5" y="1" width="11" height="7.5" rx="2.5" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
    <circle cx="-4.5" cy="-2" r="4.5" fill="#15803d" stroke="#052e16" strokeWidth="0.8" />
    <circle cx="4.5" cy="-2" r="4.5" fill="#16a34a" stroke="#052e16" strokeWidth="0.8" />
    <circle cx="0" cy="-5.5" r="5" fill="#22c55e" stroke="#052e16" strokeWidth="0.8" />
  </g>
);

const OfficeAvatar: React.FC<{
  cx: number;
  cy: number;
  label: string;
  shirtColor: string;
  hairColor: string;
  statusColor: string;
  isSelected?: boolean;
  isSelf?: boolean;
  opacity?: number;
  onClick?: () => void;
}> = ({
  cx,
  cy,
  label,
  shirtColor,
  hairColor,
  statusColor,
  isSelected = false,
  isSelf = false,
  opacity = 1,
  onClick,
}) => {
  const pillW = Math.max(62, label.length * 6.3 + 22);
  return (
    <g
      transform={`translate(${cx}, ${cy})`}
      onClick={onClick}
      className={onClick ? 'cursor-pointer' : 'pointer-events-none'}
      opacity={opacity}
    >
      {(isSelected || isSelf) && (
        <ellipse
          cx="0"
          cy="6"
          rx="18"
          ry="11"
          fill={isSelf ? 'rgba(34, 211, 238, 0.20)' : 'rgba(245, 158, 11, 0.18)'}
          stroke={isSelf ? '#22d3ee' : statusColor}
          strokeWidth="1.8"
          strokeDasharray={isSelected ? '4 3' : undefined}
        />
      )}

      <ellipse cx="0" cy="9" rx="9.5" ry="4.5" fill="rgba(0, 0, 0, 0.42)" />
      <rect
        x="-7.5"
        y="-1"
        width="15"
        height="10.5"
        rx="4.8"
        fill={shirtColor}
        stroke="#090d16"
        strokeWidth="1.1"
      />
      <path d="M -2.8 0 L 0 3.2 L 2.8 0" fill="none" stroke="#ffffff" strokeWidth="1.1" opacity="0.85" />
      <circle cx="0" cy="-7" r="7" fill="#ecc19c" stroke="#090d16" strokeWidth="1.1" />
      <path
        d="M -7 -7.3 C -7 -14.2, 7 -14.2, 7 -7.3 C 5 -10.2, -5 -10.2, -7 -7.3 Z"
        fill={hairColor}
      />
      <circle cx="-2.2" cy="-6.2" r="0.95" fill="#090d16" />
      <circle cx="2.2" cy="-6.2" r="0.95" fill="#090d16" />

      <g transform="translate(0, -24)">
        <rect
          x={-pillW / 2}
          y="-8.5"
          width={pillW}
          height="16.5"
          rx="8.25"
          fill="rgba(5, 8, 20, 0.92)"
          stroke={isSelf ? '#22d3ee' : isSelected ? statusColor : 'rgba(148,163,184,0.32)'}
          strokeWidth={isSelected || isSelf ? '1.3' : '0.9'}
        />
        <circle cx={-pillW / 2 + 8.5} cy="-0.2" r="3" fill={statusColor} />
        <text
          x={-pillW / 2 + 15}
          y="2.7"
          fill="#f8fafc"
          fontSize="8.6"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {label}
        </text>
      </g>
    </g>
  );
};

const SELF_STATUS_CHOICES: Array<{ id: PresenceStatus; label: string }> = [
  { id: 'OPEN', label: 'Open' },
  { id: 'DEEP_FOCUS', label: 'Deep Focus' },
  { id: 'QUIET_RECHARGE', label: 'Quiet Break (No Chat)' },
  { id: 'COFFEE', label: 'Coffee' },
  { id: 'TREATS', label: 'Treats' },
  { id: 'CARPOOL', label: 'Carpool' },
  { id: 'INVISIBLE', label: 'Invisible (Hide Me)' },
];

export const OfficeMapCanvas: React.FC = () => {
  const {
    theme,
    userFloor,
    setUserFloor,
    selfStatus,
    selfStatusNote,
    updateSelfPresence,
    geofence,
    beacons,
    updateDeskCoords,
    enterOfficeGeofence,
    setActiveTab,
    setActiveChatChannelId,
    setBeacons,
    session,
    openDirectChatWithColleague,
    joinCoLearnStudyGroup,
    blindKpiMatches,
    toggleCoLearnOptIn,
    openQuickChat,
    currentGen3UserId,
    liveCampusPeers,
    liveCampusMessages,
    sendLiveCampusMessage,
    liveMutualMatches,
  } = useFloorPulse();
  const grid = useMemo(() => buildOfficeGrid(), []);

  const matchedPeerTopicMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of blindKpiMatches) {
      for (const peerId of m.mutuallyRevealedPeerIds) {
        if (!map.has(peerId)) {
          map.set(peerId, m.topicLabel);
        }
      }
    }
    for (const liveMatch of liveMutualMatches) {
      map.set(`live-${liveMatch.peer_id}`, liveMatch.topic_hint);
    }
    return map;
  }, [blindKpiMatches, liveMutualMatches]);

  const primaryMatch = blindKpiMatches[0] ?? null;

  const [activeFloor, setActiveFloor] = useState<FloorId>(userFloor);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PresenceStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_COLLEAGUES[2].id);
  const [pingSentTo, setPingSentTo] = useState<string | null>(null);
  const [mapStyle, setMapStyle] = useState<'office' | 'blueprint'>('office');
  const [isWalking, setIsWalking] = useState(false);
  const [activeWalkTarget, setActiveWalkTarget] = useState<GridPoint | null>(null);
  const [ridingLiftLabel, setRidingLiftLabel] = useState<string | null>(null);
  const [strategyMeetingActive, setStrategyMeetingActive] = useState(false);

  // Map Utility Innovation: Ephemeral Help Flag, Desk Sticky Notes, Polite Knocks & Collective Team Plant
  const [helpFlag, setHelpFlag] = useState<EphemeralHelpFlag | null>(null);
  const [helpFlagOpen, setHelpFlagOpen] = useState(false);
  const [helpFlagInput, setHelpFlagInput] = useState('');
  const [stickyNotes, setStickyNotes] = useState<DeskStickyNote[]>([
    {
      id: 'note-seed-1',
      targetColleagueId: 'col-priya',
      authorName: 'Arjun Mehta',
      text: 'Left Amplify Gen 3 RLS policy notes on your desk — ping whenever free!',
      createdAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
    },
  ]);
  const [noteDraft, setNoteDraft] = useState('');
  const [silentKnocks, setSilentKnocks] = useState<SilentKnock[]>([]);
  const [collectiveHelps, setCollectiveHelps] = useState(2);

  // FloorPulse 2.0 Cooperative Workplace RPG state (100% opt-in, zero individual leaderboards)
  const [rpgPanel, setRpgPanel] = useState<'NONE' | 'NPC' | 'LIBRARY' | 'AVATAR'>('NONE');
  const [npcQuestion, setNpcQuestion] = useState('');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [companionSpecies, setCompanionSpecies] = useState<CompanionSpecies>('KODA_OWL');
  const [outfitColor, setOutfitColor] = useState<string>(AVATAR_OUTFIT_COLORS[0].hex);
  const [selectedGuildId, setSelectedGuildId] = useState<string>(COOPERATIVE_GUILDS[0].id);
  const [visitedRooms, setVisitedRooms] = useState<string[]>(['cloud-sec']);

  // Playable RPG Game HUD state: Hit Enter to chat, 1-5 emotes, E interact, Fog-of-War & Quests
  const [gameChatOpen, setGameChatOpen] = useState(false);
  const [gameChatInput, setGameChatInput] = useState('');
  const gameChatInputRef = useRef<HTMLInputElement | null>(null);
  const [speechBubbles, setSpeechBubbles] = useState<SpeechBubbleState[]>([]);
  const [proximityFeed, setProximityFeed] = useState<ProximityLogEntry[]>([
    {
      id: 'sys-welcome',
      kind: 'SYSTEM',
      author: 'Campus',
      text: 'Press Enter to chat nearby, 1–5 for emotes, WASD to walk, E to interact.',
    },
  ]);
  const [proximityMessagesSent, setProximityMessagesSent] = useState(0);
  const [fogOfWarEnabled, setFogOfWarEnabled] = useState(false);
  const [questHudOpen, setQuestHudOpen] = useState(false);
  const [mapToolsOpen, setMapToolsOpen] = useState(false);
  const [kpiBannerOpen, setKpiBannerOpen] = useState(false);
  const [discoveryToast, setDiscoveryToast] = useState<string | null>(null);
  const [userFacing, setUserFacing] = useState<AvatarFacing>('DOWN');
  const [walkStepPhase, setWalkStepPhase] = useState<0 | 1>(0);
  const lastKeyStepRef = useRef<number>(0);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const activeGameQuests = useMemo(
    () =>
      computeActiveGameQuests({
        visitedRoomsCount: visitedRooms.length,
        proximityMessagesSent,
        stickyNotesCount: stickyNotes.length,
        collectiveHelps,
      }),
    [visitedRooms.length, proximityMessagesSent, stickyNotes.length, collectiveHelps],
  );
  const completedQuestsCount = activeGameQuests.filter((q) => q.completed).length;

  // Auto-prune expired floating speech bubbles every second
  useEffect(() => {
    if (speechBubbles.length === 0) return undefined;
    const id = window.setInterval(() => {
      const now = Date.now();
      setSpeechBubbles((prev) => prev.filter((b) => b.expiresAtMs > now));
    }, 1000);
    return () => window.clearInterval(id);
  }, [speechBubbles.length]);

  const spawnSpeechBubble = useCallback(
    (actorId: string, authorName: string, text: string, accent: string, ttlMs = 7000) => {
      const expiresAtMs = Date.now() + ttlMs;
      setSpeechBubbles((prev) => [
        ...prev.filter((b) => b.actorId !== actorId),
        { actorId, authorName, text, accent, expiresAtMs },
      ]);
    },
    [],
  );

  const appendProximityLog = useCallback((entry: Omit<ProximityLogEntry, 'id'>) => {
    setProximityFeed((prev) => [
      ...prev.slice(-5),
      { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
    ]);
  }, []);

  const teamPlant = useMemo(() => computeTeamPlantStage(collectiveHelps), [collectiveHelps]);
  const companion = COMPANION_CATALOG[companionSpecies];
  const companionStage = useMemo(() => computeCompanionStage(collectiveHelps), [collectiveHelps]);
  const npcReply = useMemo(() => askReceptionGuideNpc(npcQuestion), [npcQuestion]);
  const libraryResults = useMemo(() => searchKnowledgeLibrary(libraryQuery), [libraryQuery]);
  const activeGuild = COOPERATIVE_GUILDS.find((g) => g.id === selectedGuildId) ?? COOPERATIVE_GUILDS[0];
  const activeHelpFlag = isHelpFlagActive(helpFlag) ? helpFlag : null;
  const collectiveAchievements = useMemo(
    () =>
      computeCollectiveAchievements({
        visitedRoomsCount: visitedRooms.length,
        collectiveHelps,
        hasActiveHelpFlag: Boolean(activeHelpFlag),
        stickyNotesCount: stickyNotes.length,
      }),
    [visitedRooms.length, collectiveHelps, activeHelpFlag, stickyNotes.length],
  );

  const seenLiveMsgIdsRef = useRef<Set<number>>(new Set());

  // Surface incoming real-time PostgreSQL 17 messages from other signed-in teammates
  // as live floating RPG speech bubbles above their avatars + in the 3-line Proximity Feed!
  useEffect(() => {
    if (liveCampusMessages.length === 0) return;
    // Seed initial history IDs on first hydration so old messages don't flood bubbles on reload
    if (seenLiveMsgIdsRef.current.size === 0) {
      for (const m of liveCampusMessages) {
        seenLiveMsgIdsRef.current.add(m.id);
      }
      const recent = liveCampusMessages.slice(-3);
      if (recent.length > 0) {
        setProximityFeed(
          recent.map((m) => ({
            id: `pg-init-${m.id}`,
            kind: m.channel_type === 'WHISPER' || m.channel_type === 'DM' ? 'WHISPER' : 'PROXIMITY',
            author: m.sender_name.split(' ')[0],
            text: m.body,
            meta: m.channel_type === 'PROXIMITY' ? `F${m.floor} live` : 'private',
          })),
        );
      }
      return;
    }

    for (const m of liveCampusMessages) {
      if (seenLiveMsgIdsRef.current.has(m.id)) continue;
      seenLiveMsgIdsRef.current.add(m.id);
      if (m.sender_id === currentGen3UserId) continue;

      const isPrivate = m.channel_type === 'WHISPER' || m.channel_type === 'DM';
      spawnSpeechBubble(
        `live-${m.sender_id}`,
        m.sender_name,
        isPrivate ? `[Private] ${m.body}` : m.body,
        isPrivate ? '#c084fc' : '#34d399',
        8500,
      );
      appendProximityLog({
        kind: isPrivate ? 'WHISPER' : 'PROXIMITY',
        author: isPrivate ? `From ${m.sender_name.split(' ')[0]}` : m.sender_name.split(' ')[0],
        text: m.body,
        meta: isPrivate ? 'live DM' : `F${m.floor} live`,
      });
    }
  }, [liveCampusMessages, currentGen3UserId, spawnSpeechBubble, appendProximityLog]);

  const liveColleagues = useMemo(() => {
    const liveFirstNames = new Set(
      liveCampusPeers
        .filter((p) => p.in_campus && p.aura !== 'INVISIBLE')
        .map((p) => p.display_name.trim().split(' ')[0].toLowerCase()),
    );
    const base = INITIAL_COLLEAGUES.filter(
      (c) => !liveFirstNames.has(c.name.trim().split(' ')[0].toLowerCase()),
    ).map((c) =>
      strategyMeetingActive && c.id === 'col-meera'
        ? {
            ...c,
            floorId: 'F5' as FloorId,
            roomId: 'strategy-room',
            coords: { x: 9, y: 11 },
            status: 'DEEP_FOCUS' as PresenceStatus,
            statusNote: 'In Strategy Room 1:1 discussion (F5) — do not disturb',
          }
        : c,
    );
    const syncedPeers: ColleaguePin[] = liveCampusPeers
      .filter((p) => p.in_campus && p.aura !== 'INVISIBLE' && p.desk_x !== null && p.desk_y !== null)
      .map((p) => {
        const initials = p.display_name
          .split(' ')
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        const floorId = (`F${p.floor}` === 'F1' || `F${p.floor}` === 'F5' ? `F${p.floor}` : 'F4') as FloorId;
        const isLoggedOut = p.aura === 'LOGGED_OUT';
        const loggedOutMs = p.logged_out_at ? new Date(p.logged_out_at).getTime() : Date.now();
        const remainingSecs = Math.max(0, Math.ceil((loggedOutMs + 3 * 60_000 - Date.now()) / 1000));
        const remainingLabel =
          remainingSecs <= 60 ? '<1m' : `${Math.ceil(remainingSecs / 60)}m`;
        return {
          id: `live-${p.owner_id}`,
          name: isLoggedOut ? `${p.display_name} · Logged Out` : `${p.display_name} (Live)`,
          initials: initials || 'LP',
          role: p.role_title || 'Teammate',
          team: 'Live AWS Amplify Gen 3',
          floorId,
          roomId: 'cloud-sec-pod',
          coords: { x: p.desk_x ?? 6, y: p.desk_y ?? 5 },
          status: (p.aura as PresenceStatus) || 'OPEN',
          statusNote: isLoggedOut
            ? `Signed out · disappearing from map in ${remainingLabel}. Leave a Desk Sticky Note below.`
            : 'Live multiplayer presence synced via PostgreSQL 17 RLS',
          skills: isLoggedOut ? ['Logged Out', 'Leave Sticky Note'] : ['Live Peer', 'Amplify Gen 3'],
          avatarGradient: (isLoggedOut ? ['#475569', '#334155'] : ['#06b6d4', '#6366f1']) as [
            string,
            string,
          ],
        };
      });
    return [...syncedPeers, ...base];
  }, [strategyMeetingActive, liveCampusPeers]);

  const proximityDock = useMemo(() => {
    if (!geofence.monitoringActive || !geofence.deskCoords || activeFloor !== userFloor) {
      return { peers: [], primaryPeer: null, whisperCommand: '' };
    }
    return getProximityDockSummary(liveColleagues, userFloor, geofence.deskCoords);
  }, [geofence.monitoringActive, geofence.deskCoords, activeFloor, userFloor, liveColleagues]);

  const liveOnlineCount = useMemo(
    () =>
      liveCampusPeers.filter(
        (p) => p.in_campus && p.aura !== 'INVISIBLE' && p.aura !== 'LOGGED_OUT',
      ).length + (session.mode === 'AMPLIFY_AUTH' && geofence.monitoringActive && selfStatus !== 'INVISIBLE' ? 1 : 0),
    [liveCampusPeers, session.mode, geofence.monitoringActive, selfStatus],
  );

  const liveLoggedOutCount = useMemo(
    () => liveCampusPeers.filter((p) => p.in_campus && p.aura === 'LOGGED_OUT').length,
    [liveCampusPeers],
  );

  const helperSearch = useMemo(
    () => findAvailableHelpers(liveColleagues, query),
    [liveColleagues, query],
  );

  const walkTimerRef = useRef<number | null>(null);
  const deskRef = useRef<GridPoint | null>(geofence.deskCoords);
  deskRef.current = geofence.deskCoords;

  const isInElevator =
    geofence.monitoringActive &&
    activeFloor === userFloor &&
    geofence.deskCoords !== null &&
    geofence.deskCoords.x === ELEVATOR_POINT.x &&
    (geofence.deskCoords.y === 6 || geofence.deskCoords.y === 7);

  // Track explored rooms locally for personal Campus Explorer journal (never sent to managers)
  useEffect(() => {
    if (!geofence.monitoringActive || !geofence.deskCoords || activeFloor !== userFloor) return;
    const { x, y } = geofence.deskCoords;
    const room = OFFICE_ROOMS.find(
      (r) =>
        r.floorId === userFloor &&
        x >= r.bounds.x &&
        x < r.bounds.x + r.bounds.w &&
        y >= r.bounds.y &&
        y < r.bounds.y + r.bounds.h,
    );
    if (room) {
      setVisitedRooms((prev) => {
        if (prev.includes(room.id)) return prev;
        setDiscoveryToast(`Room Discovered: ${room.shortLabel} (${room.floorId})`);
        window.setTimeout(() => setDiscoveryToast(null), 3200);
        return [...prev, room.id];
      });
    }
  }, [geofence.monitoringActive, geofence.deskCoords, activeFloor, userFloor]);

  // Detect if avatar is standing inside an interactive room portal (e.g., Career Lounge -> KPI Board)
  const currentRoomPortal = useMemo(() => {
    if (!geofence.monitoringActive || !geofence.deskCoords || activeFloor !== userFloor) {
      return null;
    }
    const { x, y } = geofence.deskCoords;
    const room = OFFICE_ROOMS.find(
      (r) =>
        r.floorId === userFloor &&
        x >= r.bounds.x &&
        x < r.bounds.x + r.bounds.w &&
        y >= r.bounds.y &&
        y < r.bounds.y + r.bounds.h,
    );
    if (!room) return null;

    type PortalAction =
      | { kind: 'TAB'; tab: 'workhub' | 'commute' | 'mindmap' | 'safety'; channelId?: string }
      | { kind: 'STRATEGY_1ON1' }
      | { kind: 'SET_AURA'; status: PresenceStatus; note: string }
      | { kind: 'DROP_BEACON'; beaconKind: 'COFFEE' | 'TREATS' | 'EVENT'; title: string; location: string };

    const mapPortal = (
      roomLabel: string,
      ctaLabel: string,
      action: PortalAction,
    ) => ({ roomLabel, ctaLabel, action });

    switch (room.id) {
      case 'mentorship':
        return mapPortal('Career Lounge', 'Open KPI Board & Mindmap', { kind: 'TAB', tab: 'mindmap' });
      case 'strategy-room':
        return mapPortal(
          'Strategy Room',
          strategyMeetingActive ? 'End 1:1 with Meera' : 'Schedule Manager 1:1 (Meera)',
          { kind: 'STRATEGY_1ON1' },
        );
      case 'wellness':
        return mapPortal(
          'Wellness Room',
          selfStatus === 'QUIET_RECHARGE' ? 'End Quiet Recharge' : 'Start Quiet Recharge (No Nudges)',
          {
            kind: 'SET_AURA',
            status: selfStatus === 'QUIET_RECHARGE' ? 'OPEN' : 'QUIET_RECHARGE',
            note:
              selfStatus === 'QUIET_RECHARGE'
                ? 'Refreshed from Wellness Room — open on campus'
                : 'Recharging in Floor 5 Wellness Room — please do not nudge',
          },
        );
      case 'townhall':
        return mapPortal('Townhall Stage', 'Broadcast Townhall Event', {
          kind: 'DROP_BEACON',
          beaconKind: 'EVENT',
          title: 'Live Campus Townhall & Q&A on Floor 5 Stage!',
          location: 'Townhall Stage (F5)',
        });
      case 'terrace':
        return mapPortal('Terrace Deck', 'Ping Terrace Chai Walk', {
          kind: 'DROP_BEACON',
          beaconKind: 'COFFEE',
          title: '10-min Fresh Air & Chai Walk on Floor 5 Terrace',
          location: 'Terrace Deck (F5)',
        });
      case 'exec-suite':
        return mapPortal('VP & Staff Eng', 'Open Promotion Mindmap', { kind: 'TAB', tab: 'mindmap' });
      case 'cab-bay':
        return mapPortal('Safe Cab Bay', 'Open Safe Commute & OTP', { kind: 'TAB', tab: 'commute' });
      case 'security-desk':
      case 'people-ops':
        return mapPortal(room.shortLabel, 'Open Safety Shield', { kind: 'TAB', tab: 'safety' });
      case 'it-desk':
        return mapPortal('IT Helpdesk', 'Open IT Support Chat', {
          kind: 'TAB',
          tab: 'workhub',
          channelId: 'ch-cloud-sec',
        });
      case 'chai-bar':
        return mapPortal('Chai & Bakery', 'Set Coffee Break Aura', {
          kind: 'SET_AURA',
          status: 'COFFEE',
          note: 'Grabbing chai at Floor 1 Chai & Bakery — join in!',
        });
      case 'cloud-sec':
        return mapPortal('Cloud Sec Pod', 'Open #floor-4-cloud-sec', {
          kind: 'TAB',
          tab: 'workhub',
          channelId: 'ch-cloud-sec',
        });
      case 'war-room':
        return mapPortal('Glass War Room', 'Open Sprint & Jira Hub', {
          kind: 'TAB',
          tab: 'workhub',
          channelId: 'ch-sprint-jira',
        });
      case 'pantry':
        return mapPortal('Pantry Treats', 'Drop Sweets Beacon', {
          kind: 'DROP_BEACON',
          beaconKind: 'TREATS',
          title: 'Fresh snacks & sweets available at Floor 4 Pantry!',
          location: 'Pantry Treats (F4)',
        });
      case 'coffee-lounge':
        return mapPortal(
          'Coffee Gupshup',
          selfStatus === 'QUIET_RECHARGE' ? 'Open to Chat Again' : 'Chill Quietly (No Nudges)',
          {
            kind: 'SET_AURA',
            status: selfStatus === 'QUIET_RECHARGE' ? 'COFFEE' : 'QUIET_RECHARGE',
            note:
              selfStatus === 'QUIET_RECHARGE'
                ? 'Open for coffee gupshup on Floor 4'
                : 'Chilling at Coffee Lounge — quiet break, no nudges right now',
          },
        );
      case 'product-bay':
        return mapPortal('Product & UX', 'Open Team Quests', { kind: 'TAB', tab: 'mindmap' });
      case 'focus-pods':
        return mapPortal('Quiet Focus Pods', 'Open Focus Coach', { kind: 'TAB', tab: 'mindmap' });
      default:
        return null;
    }
  }, [geofence.monitoringActive, geofence.deskCoords, activeFloor, userFloor, strategyMeetingActive, selfStatus]);

  const stopWalking = useCallback(() => {
    if (walkTimerRef.current !== null) {
      window.clearInterval(walkTimerRef.current);
      walkTimerRef.current = null;
    }
    setIsWalking(false);
  }, []);

  useEffect(() => stopWalking, [stopWalking]);

  useEffect(() => {
    if (!geofence.monitoringActive) stopWalking();
  }, [geofence.monitoringActive, stopWalking]);

  // Smooth step-by-step animated A* walking along corridors (135ms/tile) with optional arrival callback
  const walkToPoint = useCallback(
    (target: GridPoint, onArrive?: () => void) => {
      if (!geofence.monitoringActive || !deskRef.current) return;
      if (!isWalkable(grid, target)) return;

      const computed = findShortestPath(grid, deskRef.current, target);
      if (computed.path.length <= 1) {
        setActiveWalkTarget(null);
        if (onArrive) onArrive();
        return;
      }

      stopWalking();
      const steps = computed.path.slice(1);
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) {
        updateDeskCoords(steps[steps.length - 1]);
        setActiveWalkTarget(null);
        if (onArrive) onArrive();
        return;
      }
      let idx = 0;
      setIsWalking(true);
      setActiveWalkTarget(target);

      walkTimerRef.current = window.setInterval(() => {
        if (idx >= steps.length) {
          stopWalking();
          setActiveWalkTarget(null);
          if (onArrive) onArrive();
          return;
        }
        const prevPt = deskRef.current ?? steps[idx];
        const nextPt = steps[idx];
        setUserFacing((cur) => computeFacingDirection(prevPt, nextPt, cur));
        setWalkStepPhase((p) => (p === 0 ? 1 : 0));
        updateDeskCoords(nextPt);
        idx += 1;
      }, 135);
    },
    [geofence.monitoringActive, grid, stopWalking, updateDeskCoords],
  );

  // Ride the East Elevator Core to another floor (and optionally continue walking to a colleague!)
  const rideElevatorToFloor = useCallback(
    (targetFloor: FloorId, destinationAfterLift?: GridPoint) => {
      if (!geofence.monitoringActive) return;
      if (targetFloor === userFloor) {
        setActiveFloor(targetFloor);
        if (destinationAfterLift) walkToPoint(destinationAfterLift);
        return;
      }

      const startLiftTransition = () => {
        setRidingLiftLabel(`Riding Lift ${userFloor} → ${targetFloor}...`);
        window.setTimeout(() => {
          setUserFloor(targetFloor);
          setActiveFloor(targetFloor);
          updateDeskCoords(ELEVATOR_POINT);
          setRidingLiftLabel(null);
          if (destinationAfterLift) {
            // Walk out of elevator to destination on the new floor
            const steps = findShortestPath(grid, ELEVATOR_POINT, destinationAfterLift).path.slice(1);
            if (steps.length > 0) {
              let idx = 0;
              setIsWalking(true);
              walkTimerRef.current = window.setInterval(() => {
                if (idx >= steps.length) {
                  stopWalking();
                  return;
                }
                updateDeskCoords(steps[idx]);
                idx += 1;
              }, 135);
            }
          }
        }, 550);
      };

      setActiveFloor(userFloor);
      walkToPoint(ELEVATOR_POINT, startLiftTransition);
    },
    [geofence.monitoringActive, userFloor, setUserFloor, updateDeskCoords, grid, walkToPoint, stopWalking],
  );

  const triggerRoomPortalAction = useCallback(() => {
    if (!currentRoomPortal) return;
    const act = currentRoomPortal.action;
    if (act.kind === 'STRATEGY_1ON1') {
      const next = !strategyMeetingActive;
      setStrategyMeetingActive(next);
      updateSelfPresence(
        next ? 'DEEP_FOCUS' : 'OPEN',
        next
          ? 'In Strategy Room 1:1 with Meera Iyer (F5)'
          : 'Finished Strategy Room 1:1 — open on campus',
      );
      appendProximityLog({
        kind: 'SYSTEM',
        author: 'Strategy Room',
        text: next ? 'Started 1:1 with Meera Iyer (F5)' : 'Ended 1:1 with Meera Iyer',
      });
    } else if (act.kind === 'SET_AURA') {
      updateSelfPresence(act.status, act.note);
      spawnSpeechBubble('SELF', session.userName, act.note.slice(0, 42), '#22d3ee');
    } else if (act.kind === 'DROP_BEACON') {
      setBeacons((prev) => [
        {
          id: `beacon-room-${Date.now()}`,
          kind: act.beaconKind,
          title: act.title,
          location: act.location,
          hostName: session.userName,
          startsIn: 'Now',
          attendees: [session.userName],
        },
        ...prev,
      ]);
      spawnSpeechBubble('SELF', session.userName, act.title.slice(0, 42), '#f59e0b');
      appendProximityLog({
        kind: 'SYSTEM',
        author: currentRoomPortal.roomLabel,
        text: `Dropped live beacon: ${act.title}`,
      });
    } else if (act.kind === 'TAB') {
      if (act.channelId) setActiveChatChannelId(act.channelId);
      setActiveTab(act.tab);
    }
  }, [
    currentRoomPortal,
    strategyMeetingActive,
    updateSelfPresence,
    appendProximityLog,
    spawnSpeechBubble,
    session.userName,
    setBeacons,
    setActiveChatChannelId,
    setActiveTab,
  ]);

  const triggerGameEmote = useCallback(
    (emote: GameEmote) => {
      if (!geofence.monitoringActive || !deskRef.current) return;
      spawnSpeechBubble('SELF', session.userName, `[${emote.badge}] ${emote.bubbleText}`, emote.accent, 6000);
      setProximityMessagesSent((n) => n + 1);
      if (session.mode === 'AMPLIFY_AUTH') {
        void sendLiveCampusMessage({
          channelType: 'PROXIMITY',
          body: `[${emote.badge}] ${emote.bubbleText}`,
        });
      }
      const nearby = findNearbyColleagues(liveColleagues, userFloor, deskRef.current);
      appendProximityLog({
        kind: 'EMOTE',
        author: session.userName.split(' ')[0],
        text: emote.bubbleText,
        meta: nearby.length > 0 ? `${nearby.length} nearby` : 'solo',
      });
      const reply = pickNearbyColleagueReply(nearby, emote.bubbleText);
      if (reply) {
        window.setTimeout(() => {
          spawnSpeechBubble(reply.colleague.id, reply.colleague.name, reply.reply, '#34d399', 6500);
          appendProximityLog({
            kind: 'PROXIMITY',
            author: reply.colleague.name.split(' ')[0],
            text: reply.reply,
          });
        }, 550);
      }
    },
    [geofence.monitoringActive, session.userName, liveColleagues, userFloor, spawnSpeechBubble, appendProximityLog],
  );

  const handleGameChatSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseGameChatCommand(gameChatInput);
      setGameChatInput('');
      setGameChatOpen(false);
      gameChatInputRef.current?.blur();
      if (parsed.kind === 'EMPTY' || !geofence.monitoringActive || !deskRef.current) return;

      if (parsed.kind === 'EMOTE') {
        triggerGameEmote(parsed.emote);
        return;
      }

      if (parsed.kind === 'HELP_FLAG') {
        const flag = createHelpFlag(parsed.topic, 15);
        if (flag) {
          setHelpFlag(flag);
          setCollectiveHelps((c) => c + 1);
          spawnSpeechBubble('SELF', session.userName, `Help Flag: ${parsed.topic}`, '#f59e0b', 7500);
          appendProximityLog({
            kind: 'SYSTEM',
            author: 'Help Flag',
            text: `Raised 15m flag: "${parsed.topic}"`,
          });
        }
        return;
      }

      if (parsed.kind === 'SIT_OPEN_SEAT') {
        updateSelfPresence('COFFEE', 'Open Seat — join me for coffee or lunch!');
        spawnSpeechBubble('SELF', session.userName, 'Open Seat · Join me!', '#38bdf8', 7500);
        appendProximityLog({
          kind: 'SYSTEM',
          author: session.userName.split(' ')[0],
          text: 'Took an open seat ("Join me!")',
        });
        return;
      }

      if (parsed.kind === 'WHISPER') {
        const q = parsed.targetQuery.toLowerCase();
        const target = liveColleagues.find((c) => c.name.toLowerCase().includes(q));
        if (!target) {
          appendProximityLog({
            kind: 'SYSTEM',
            author: 'Whisper',
            text: `No teammate matching "${parsed.targetQuery}" found.`,
          });
          return;
        }
        setProximityMessagesSent((n) => n + 1);
        spawnSpeechBubble('SELF', session.userName, `→ ${target.name.split(' ')[0]}: ${parsed.text}`, '#a78bfa', 6500);
        if (session.mode === 'AMPLIFY_AUTH' && target.id.startsWith('live-')) {
          void sendLiveCampusMessage({
            channelType: 'WHISPER',
            recipientId: target.id.slice('live-'.length),
            recipientName: target.name,
            body: parsed.text,
          });
        }
        appendProximityLog({
          kind: 'WHISPER',
          author: `To ${target.name.split(' ')[0]}`,
          text: parsed.text,
          meta: 'private',
        });
        return;
      }

      // Proximity chat (heard by colleagues within 5 Manhattan tiles + persisted live to PostgreSQL 17!)
      const nearby = findNearbyColleagues(liveColleagues, userFloor, deskRef.current);
      setProximityMessagesSent((n) => n + 1);
      spawnSpeechBubble('SELF', session.userName, parsed.text, '#22d3ee', 7500);
      updateSelfPresence(selfStatus, parsed.text);
      if (session.mode === 'AMPLIFY_AUTH') {
        void sendLiveCampusMessage({
          channelType: 'PROXIMITY',
          body: parsed.text,
        });
      }
      appendProximityLog({
        kind: 'PROXIMITY',
        author: session.userName.split(' ')[0],
        text: parsed.text,
        meta: nearby.length > 0 ? `heard by ${nearby.length}` : 'nearby',
      });
      const reply = pickNearbyColleagueReply(nearby, parsed.text);
      if (reply) {
        window.setTimeout(() => {
          spawnSpeechBubble(reply.colleague.id, reply.colleague.name, reply.reply, '#34d399', 6500);
          appendProximityLog({
            kind: 'PROXIMITY',
            author: reply.colleague.name.split(' ')[0],
            text: reply.reply,
          });
        }, 650);
      }
    },
    [
      gameChatInput,
      geofence.monitoringActive,
      triggerGameEmote,
      session.userName,
      spawnSpeechBubble,
      appendProximityLog,
      updateSelfPresence,
      liveColleagues,
      userFloor,
      selfStatus,
    ],
  );

  // Real-time WASD / Arrow-Key walking + Enter to chat + E to interact + 1-5 Emotes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (e.key === 'Escape' && (gameChatOpen || tag === 'input' || tag === 'textarea')) {
        e.preventDefault();
        setGameChatOpen(false);
        gameChatInputRef.current?.blur();
        (document.activeElement as HTMLElement | null)?.blur?.();
        return;
      }
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!geofence.monitoringActive || !deskRef.current) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        setGameChatOpen(true);
        window.setTimeout(() => gameChatInputRef.current?.focus(), 20);
        return;
      }

      if (e.key === 'Tab' && proximityDock.whisperCommand) {
        e.preventDefault();
        const cmd = proximityDock.whisperCommand;
        setGameChatOpen(true);
        setGameChatInput(cmd);
        const inputEl = gameChatInputRef.current;
        if (inputEl) {
          inputEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          inputEl.focus();
          window.setTimeout(() => {
            inputEl.focus();
            inputEl.setSelectionRange(cmd.length, cmd.length);
          }, 20);
        }
        return;
      }

      if (e.key.toLowerCase() === 'c' && proximityDock.primaryPeer && !e.repeat) {
        e.preventDefault();
        setSelectedId(proximityDock.primaryPeer.id);
        openQuickChat(proximityDock.primaryPeer.id, 'Nearby Floor Chat');
        return;
      }

      if (e.key.toLowerCase() === 'e' && currentRoomPortal) {
        e.preventDefault();
        triggerRoomPortalAction();
        return;
      }

      const matchedEmote = GAME_EMOTES.find((em) => em.key === e.key);
      if (matchedEmote) {
        e.preventDefault();
        triggerGameEmote(matchedEmote);
        return;
      }

      if (activeFloor !== userFloor) return;

      const keyMap: Record<string, WalkDirection> = {
        w: 'UP',
        arrowup: 'UP',
        s: 'DOWN',
        arrowdown: 'DOWN',
        a: 'LEFT',
        arrowleft: 'LEFT',
        d: 'RIGHT',
        arrowright: 'RIGHT',
      };
      const dir = keyMap[e.key.toLowerCase()];
      if (!dir) return;

      e.preventDefault();
      const nowMs = Date.now();
      if (e.repeat && nowMs - lastKeyStepRef.current < 125) return;
      lastKeyStepRef.current = nowMs;

      stopWalking();
      setUserFacing(dir);
      const next = stepWalkableMove(grid, deskRef.current, dir);
      if (next.x !== deskRef.current.x || next.y !== deskRef.current.y) {
        setWalkStepPhase((p) => (p === 0 ? 1 : 0));
        updateDeskCoords(next);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    geofence.monitoringActive,
    activeFloor,
    userFloor,
    grid,
    stopWalking,
    updateDeskCoords,
    gameChatOpen,
    currentRoomPortal,
    triggerRoomPortalAction,
    triggerGameEmote,
    proximityDock,
    openQuickChat,
  ]);

  const floorRooms = useMemo(() => getRoomsForFloor(activeFloor), [activeFloor]);

  const filteredColleagues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return liveColleagues.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      const room = OFFICE_ROOMS.find((r) => r.id === c.roomId);
      return (
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.team.toLowerCase().includes(q) ||
        c.floorId.toLowerCase().includes(q) ||
        c.statusNote.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        (room && room.name.toLowerCase().includes(q))
      );
    });
  }, [query, statusFilter]);

  const floorColleagues = useMemo(
    () => liveColleagues.filter((c) => c.floorId === activeFloor),
    [activeFloor, liveColleagues],
  );

  const selectedColleague: ColleaguePin | null = useMemo(() => {
    return (
      filteredColleagues.find((c) => c.id === selectedId) ??
      liveColleagues.find((c) => c.id === selectedId) ??
      filteredColleagues[0] ??
      null
    );
  }, [filteredColleagues, selectedId, liveColleagues]);

  const isCrossFloor = selectedColleague !== null && selectedColleague.floorId !== userFloor;

  // Compute A* path for the currently viewed floor (prioritizes active walk destination, clears on arrival)
  const route = useMemo(() => {
    if (!geofence.monitoringActive || !geofence.deskCoords) {
      return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
    }
    if (activeWalkTarget && activeFloor === userFloor) {
      return findShortestPath(grid, geofence.deskCoords, activeWalkTarget);
    }
    if (!selectedColleague) {
      return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
    }
    if (selectedColleague.floorId === userFloor && activeFloor === userFloor) {
      return findShortestPath(grid, geofence.deskCoords, selectedColleague.coords);
    }
    if (activeFloor === userFloor && isCrossFloor) {
      return findShortestPath(grid, geofence.deskCoords, ELEVATOR_POINT);
    }
    if (activeFloor === selectedColleague.floorId && isCrossFloor) {
      return findShortestPath(grid, ELEVATOR_POINT, selectedColleague.coords);
    }
    return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
  }, [
    grid,
    geofence.monitoringActive,
    geofence.deskCoords,
    activeWalkTarget,
    selectedColleague,
    activeFloor,
    isCrossFloor,
    userFloor,
  ]);

  const routePointsAttr = useMemo(() => {
    return route.path
      .map((pt) => `${pt.x * TILE_PX + TILE_PX / 2},${pt.y * TILE_PX + TILE_PX / 2}`)
      .join(' ');
  }, [route.path]);

  const handleSelectColleague = (col: ColleaguePin) => {
    setSelectedId(col.id);
    setActiveFloor(col.floorId);
    const sharedTopic = matchedPeerTopicMap.get(col.id);
    if (sharedTopic) {
      openQuickChat(col.id, sharedTopic);
    }
  };

  const handleTileClick = (pt: GridPoint) => {
    if (typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    setGameChatOpen(false);
    const colleagueAtTile = floorColleagues.find(
      (c) => Math.abs(c.coords.x - pt.x) <= 1 && Math.abs(c.coords.y - pt.y) <= 1,
    );
    if (colleagueAtTile) {
      setSelectedId(colleagueAtTile.id);
    }
    walkToPoint(pt);
  };

  const handleSendPing = (colleague: ColleaguePin) => {
    setPingSentTo(colleague.id);
    window.setTimeout(() => setPingSentTo((curr) => (curr === colleague.id ? null : curr)), 3200);
  };

  const isDark = theme === 'dark';
  const currentFloorMeta = CAMPUS_FLOORS.find((f) => f.id === activeFloor) ?? CAMPUS_FLOORS[1];

  return (
    <section aria-label="Interactive multi-floor corporate office map" className="space-y-3">
      {/* Compact Single-Row Search + Core Map Controls (Secondary Tools Expand on Click) */}
      <div className="fp-card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search
              className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--fp-text-muted)' }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search skill or name ("IAM", "Terraform", "Priya")...'
              aria-label="Who can help search across all floors by skill, name, or room"
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Live Multiplayer Presence Counter */}
            <span
              className="px-2.5 py-1.5 rounded-full text-[11px] font-mono border inline-flex items-center gap-1.5 tabular-nums"
              style={{
                background: 'rgba(34, 211, 238, 0.10)',
                borderColor: 'rgba(34, 211, 238, 0.35)',
                color: '#22d3ee',
              }}
              title="Real-time signed-in colleagues synced via PostgreSQL 17 RLS (3s polling; logged-out peers fade out after 3 minutes)"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Live: {liveOnlineCount}
              {liveLoggedOutCount > 0 ? ` · ${liveLoggedOutCount} fading` : ''}
            </span>

            {/* Ephemeral Help Flag trigger */}
            <button
              type="button"
              onClick={() => setHelpFlagOpen((o) => !o)}
              className="fp-btn px-2.5 py-1.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1"
              style={{
                background: activeHelpFlag ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                borderColor: activeHelpFlag ? 'rgba(245, 158, 11, 0.5)' : 'var(--fp-border)',
                color: activeHelpFlag ? '#fbbf24' : 'var(--fp-text)',
              }}
            >
              <Flag className="h-3 w-3 text-amber-400" />
              {activeHelpFlag
                ? `Flag (${formatHelpFlagRemaining(activeHelpFlag)})`
                : 'Help Flag'}
            </button>

            {/* Compact Blind Co-Learn Match Pill */}
            {primaryMatch && (
              <button
                type="button"
                onClick={() => setKpiBannerOpen((o) => !o)}
                className="fp-btn px-2.5 py-1.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1"
                style={{
                  background: primaryMatch.isUserOptedIn || kpiBannerOpen
                    ? 'rgba(245, 158, 11, 0.14)'
                    : 'transparent',
                  borderColor: primaryMatch.isUserOptedIn || kpiBannerOpen
                    ? 'rgba(245, 158, 11, 0.45)'
                    : 'var(--fp-border)',
                  color: primaryMatch.isUserOptedIn ? '#fbbf24' : 'var(--fp-cyan)',
                }}
              >
                <Sparkles className="h-3 w-3 text-amber-400" />
                {primaryMatch.anonymousMatchCount} Co-Learn
              </button>
            )}

            {/* Expandable Tools & Filters Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMapToolsOpen((o) => !o)}
              className="fp-btn px-2.5 py-1.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1"
              style={{
                background: mapToolsOpen || rpgPanel !== 'NONE' || statusFilter !== 'ALL'
                  ? 'var(--fp-accent-soft)'
                  : 'transparent',
                borderColor: mapToolsOpen || rpgPanel !== 'NONE' || statusFilter !== 'ALL'
                  ? 'var(--fp-cyan)'
                  : 'var(--fp-border)',
                color: mapToolsOpen || rpgPanel !== 'NONE' || statusFilter !== 'ALL'
                  ? 'var(--fp-cyan)'
                  : 'var(--fp-text-muted)',
              }}
            >
              {mapToolsOpen ? 'Hide Tools ▴' : 'Tools & Filters ▾'}
            </button>
          </div>
        </div>

        {/* Expandable Blind KPI Match Banner (Compact On-Demand) */}
        {primaryMatch && (kpiBannerOpen || primaryMatch.isUserOptedIn) && (
          <div
            className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              background: primaryMatch.isUserOptedIn
                ? 'rgba(245, 158, 11, 0.1)'
                : 'rgba(34, 211, 238, 0.08)',
              borderColor: primaryMatch.isUserOptedIn
                ? 'rgba(245, 158, 11, 0.45)'
                : 'rgba(34, 211, 238, 0.35)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              {!primaryMatch.isUserOptedIn ? (
                <span>
                  <strong style={{ color: 'var(--fp-text)' }}>Blind KPI Match:</strong>{' '}
                  <span className="font-mono text-cyan-400">
                    {primaryMatch.anonymousMatchCount} teammates
                  </span>{' '}
                  share your private goal (<strong>{primaryMatch.topicLabel}</strong>) &middot;{' '}
                  <span className="font-mono text-[11px] opacity-75">
                    PBKDF2 #{primaryMatch.hashPrefix} · raw KPIs hidden
                  </span>
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-1.5">
                  <strong className="text-amber-400">Co-Learn Unlocked:</strong>
                  {primaryMatch.mutuallyRevealedPeerIds.map((pid) => {
                    const peer = INITIAL_COLLEAGUES.find((c) => c.id === pid);
                    if (!peer) return null;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => handleSelectColleague(peer)}
                        className="fp-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold"
                        style={{
                          background: 'var(--fp-surface)',
                          borderColor: 'rgba(245, 158, 11, 0.45)',
                          color: 'var(--fp-text)',
                        }}
                      >
                        <span>{peer.name}</span>
                        <span className="font-mono text-[10px] opacity-70">({peer.floorId})</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      joinCoLearnStudyGroup(
                        primaryMatch.topicId,
                        primaryMatch.topicLabel,
                        primaryMatch.mutuallyRevealedPeerIds.length,
                      )
                    }
                    className="fp-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border font-semibold text-cyan-400"
                    style={{
                      background: 'rgba(34, 211, 238, 0.12)',
                      borderColor: 'rgba(34, 211, 238, 0.45)',
                    }}
                  >
                    Join Study Group ({primaryMatch.mutuallyRevealedPeerIds.length} in pod)
                  </button>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggleCoLearnOptIn(primaryMatch.topicId)}
              className="fp-btn px-3 py-1 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0"
              style={{
                background: primaryMatch.isUserOptedIn ? 'transparent' : 'var(--fp-surface)',
                borderColor: primaryMatch.isUserOptedIn
                  ? 'var(--fp-border)'
                  : 'rgba(34, 211, 238, 0.5)',
                color: primaryMatch.isUserOptedIn ? 'var(--fp-text-muted)' : 'var(--fp-cyan)',
              }}
            >
              {primaryMatch.isUserOptedIn ? 'Hide Match' : 'Open to Collaborate'}
            </button>
          </div>
        )}

        {/* Secondary Skill Pills, RPG Tools & Status Filters (Collapsed by Default for Clean Canvas) */}
        {mapToolsOpen && (
          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--fp-border)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              {['IAM', 'Terraform', 'Payroll', 'React'].map((skill) => (
                <button
                  key={`help-${skill}`}
                  type="button"
                  onClick={() => setQuery(query.toLowerCase() === skill.toLowerCase() ? '' : skill)}
                  className="fp-btn px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                  style={{
                    background:
                      query.toLowerCase() === skill.toLowerCase()
                        ? 'var(--fp-accent-soft)'
                        : 'transparent',
                    borderColor:
                      query.toLowerCase() === skill.toLowerCase()
                        ? 'var(--fp-cyan)'
                        : 'var(--fp-border)',
                    color:
                      query.toLowerCase() === skill.toLowerCase()
                        ? 'var(--fp-cyan)'
                        : 'var(--fp-text-muted)',
                  }}
                >
                  ? {skill}
                </button>
              ))}

              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-mono border inline-flex items-center gap-1 tabular-nums"
                style={{
                  background: 'rgba(16, 185, 129, 0.10)',
                  borderColor: 'rgba(16, 185, 129, 0.35)',
                  color: '#34d399',
                }}
                title="Collective office plant grows when teammates help each other — zero individual scores or leaderboards"
              >
                <Sprout className="h-3 w-3" />
                {teamPlant.label} &middot; {teamPlant.collectiveHelps} helps
              </span>

              {(
                [
                  ['NPC', 'Guide NPC', <Bot key="npc" className="h-3 w-3 text-cyan-400" />],
                  ['LIBRARY', 'Runbooks', <BookOpen key="lib" className="h-3 w-3 text-indigo-400" />],
                  ['AVATAR', 'Avatar & Guild', <Palette key="av" className="h-3 w-3 text-amber-400" />],
                ] as const
              ).map(([panelId, label, icon]) => (
                <button
                  key={panelId}
                  type="button"
                  onClick={() => setRpgPanel((cur) => (cur === panelId ? 'NONE' : panelId))}
                  className="fp-btn px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1"
                  style={{
                    background: rpgPanel === panelId ? 'var(--fp-accent-soft)' : 'transparent',
                    borderColor: rpgPanel === panelId ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    color: rpgPanel === panelId ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                  }}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className="fp-btn px-3 py-1 rounded-full text-[11px] font-semibold border"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                      color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* FloorPulse 2.0 Panel 1: Zero-Cost Reception Guide NPC */}
        {rpgPanel === 'NPC' && (
          <div
            className="pt-3 border-t space-y-2.5 text-xs"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="inline-flex items-center gap-1.5" style={{ color: 'var(--fp-cyan)' }}>
                <Bot className="h-4 w-4" />
                Reception Guide NPC (Zero-Cost · Zero Private PII)
              </strong>
              <div className="flex flex-wrap gap-1.5">
                {['Where do I go for a laptop?', 'Who can help with IAM?', 'Safe cab bay?', 'How does wipe work?'].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNpcQuestion(preset)}
                      className="fp-btn px-2 py-0.5 rounded-md border text-[11px]"
                      style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
                    >
                      {preset}
                    </button>
                  ),
                )}
              </div>
            </div>
            <input
              type="text"
              value={npcQuestion}
              onChange={(e) => setNpcQuestion(e.target.value)}
              placeholder="Ask the Reception Guide anything about floors, laptops, IAM, payroll, or privacy..."
              aria-label="Ask Reception Guide NPC"
              className="w-full px-3 py-2 rounded-lg border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
            <div
              className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3"
              style={{ background: 'var(--fp-accent-soft)', borderColor: 'rgba(56, 189, 248, 0.35)' }}
            >
              <span style={{ color: 'var(--fp-text)' }}>{npcReply.answer}</span>
              {npcReply.targetFloor && npcReply.targetCoords && (
                <button
                  type="button"
                  onClick={() => {
                    if (npcReply.targetColleagueId) setSelectedId(npcReply.targetColleagueId);
                    setActiveFloor(npcReply.targetFloor!);
                    if (npcReply.targetFloor === userFloor) {
                      walkToPoint(npcReply.targetCoords!);
                    } else {
                      rideElevatorToFloor(npcReply.targetFloor!, npcReply.targetCoords!);
                    }
                    setRpgPanel('NONE');
                  }}
                  className="fp-btn fp-pill-cta px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0"
                >
                  {npcReply.actionLabel ?? 'Route Me There'} &rarr;
                </button>
              )}
            </div>
          </div>
        )}

        {/* FloorPulse 2.0 Panel 2: Campus Knowledge Library & Runbook Shelf */}
        {rpgPanel === 'LIBRARY' && (
          <div
            className="pt-3 border-t space-y-2.5 text-xs"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="inline-flex items-center gap-1.5 text-indigo-300">
                <BookOpen className="h-4 w-4" />
                Campus Knowledge Library &amp; Runbooks
              </strong>
              <input
                type="search"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Filter runbooks (IAM, RLS, payroll, incident)..."
                aria-label="Filter campus knowledge library"
                className="px-3 py-1 rounded-lg border outline-none text-xs"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {libraryResults.map((kb) => (
                <div
                  key={kb.id}
                  className="p-3 rounded-xl border flex flex-col justify-between gap-2"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold" style={{ color: 'var(--fp-text)' }}>
                        {kb.title}
                      </span>
                      <span className="font-mono text-[10px] text-cyan-400 shrink-0">
                        {kb.floorId}
                      </span>
                    </div>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--fp-text-muted)' }}>
                      {kb.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                      Owner: {kb.ownerName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = liveColleagues.find((c) => c.id === kb.ownerId);
                        if (target) {
                          setSelectedId(target.id);
                          setActiveFloor(target.floorId);
                          if (target.floorId === userFloor) {
                            walkToPoint(target.coords);
                          } else {
                            rideElevatorToFloor(target.floorId, target.coords);
                          }
                        }
                        setRpgPanel('NONE');
                      }}
                      className="fp-btn text-[11px] font-semibold text-cyan-400 underline"
                    >
                      Walk to Owner &rarr;
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FloorPulse 2.0 Panel 3: Avatar Outfit, Companion Pet, Guild & Collective Achievements */}
        {rpgPanel === 'AVATAR' && (
          <div
            className="pt-3 border-t grid md:grid-cols-3 gap-4 text-xs"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <div className="space-y-2">
              <div className="font-semibold" style={{ color: 'var(--fp-text)' }}>
                Avatar Outfit &amp; Companion ({companion.name} · {companionStage.label})
              </div>
              <div className="flex items-center gap-1.5">
                {AVATAR_OUTFIT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Outfit color ${c.label}`}
                    onClick={() => setOutfitColor(c.hex)}
                    className="h-6 w-6 rounded-full border-2"
                    style={{
                      background: c.hex,
                      borderColor: outfitColor === c.hex ? '#ffffff' : 'transparent',
                    }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(Object.keys(COMPANION_CATALOG) as CompanionSpecies[]).map((sp) => {
                  const prof = COMPANION_CATALOG[sp];
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setCompanionSpecies(sp)}
                      className="fp-btn px-2.5 py-1 rounded-lg border text-[11px] font-semibold"
                      style={{
                        background: companionSpecies === sp ? 'var(--fp-accent-soft)' : 'transparent',
                        borderColor: companionSpecies === sp ? prof.accent : 'var(--fp-border)',
                        color: companionSpecies === sp ? prof.accent : 'var(--fp-text-muted)',
                      }}
                    >
                      {prof.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                {companion.tagline}
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-semibold" style={{ color: 'var(--fp-text)' }}>
                Cooperative Guild ({activeGuild.name})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COOPERATIVE_GUILDS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGuildId(g.id)}
                    className="fp-btn px-2.5 py-1 rounded-lg border text-[11px]"
                    style={{
                      background: selectedGuildId === g.id ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: selectedGuildId === g.id ? g.crestColor : 'var(--fp-border)',
                      color: selectedGuildId === g.id ? g.crestColor : 'var(--fp-text-muted)',
                    }}
                  >
                    {g.name.replace(' Guild', '')}
                  </button>
                ))}
              </div>
              <p className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                Motto: &ldquo;{activeGuild.motto}&rdquo; &middot; Rooms explored:{' '}
                <strong className="font-mono tabular-nums">{visitedRooms.length}/12</strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--fp-text)' }}>
                <Award className="h-3.5 w-3.5 text-amber-400" />
                Collective Milestones (No Rankings)
              </div>
              <div className="space-y-1">
                {collectiveAchievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="flex items-center justify-between gap-2 text-[11px]"
                    style={{ color: ach.unlocked ? '#34d399' : 'var(--fp-text-muted)' }}
                  >
                    <span>
                      {ach.unlocked ? '✓' : '○'} {ach.title}
                    </span>
                    <span className="font-mono text-[10px] opacity-80">{ach.requirement}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Ephemeral Help Flag Popover Form */}
        {helpFlagOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const created = createHelpFlag(helpFlagInput, 15);
              if (created) {
                setHelpFlag(created);
                setHelpFlagInput('');
                setHelpFlagOpen(false);
                setCollectiveHelps((c) => c + 1);
              }
            }}
            className="pt-2 border-t flex flex-wrap items-center gap-2 text-xs"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <input
              type="text"
              maxLength={48}
              value={helpFlagInput}
              onChange={(e) => setHelpFlagInput(e.target.value)}
              placeholder="e.g. Stuck on Terraform IAM, 15m?"
              aria-label="Help flag topic"
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
            <button
              type="submit"
              className="fp-btn fp-pill-cta px-3 py-1.5 rounded-lg font-semibold"
            >
              Post 15m Flag
            </button>
            {activeHelpFlag && (
              <button
                type="button"
                onClick={() => {
                  setHelpFlag(null);
                  setHelpFlagOpen(false);
                }}
                className="fp-btn px-2.5 py-1.5 rounded-lg border text-amber-300"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                Clear Flag
              </button>
            )}
          </form>
        )}

        {/* "Who Can Help?" Live Match Strip (highlights ONLY free colleagues) */}
        {helperSearch.query && (
          <div
            className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                Free helpers for <strong style={{ color: 'var(--fp-cyan)' }}>&ldquo;{helperSearch.query}&rdquo;</strong>:
              </span>
              {helperSearch.availableHelpers.length > 0 ? (
                helperSearch.availableHelpers.map((helper) => (
                  <button
                    key={`quick-helper-${helper.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedId(helper.id);
                      setActiveFloor(helper.floorId);
                      if (helper.floorId === userFloor) {
                        walkToPoint(helper.coords);
                      } else {
                        rideElevatorToFloor(helper.floorId, helper.coords);
                      }
                    }}
                    className="fp-btn px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 font-semibold"
                    style={{
                      background: 'var(--fp-accent-soft)',
                      borderColor: 'rgba(56, 189, 248, 0.45)',
                      color: 'var(--fp-cyan)',
                    }}
                  >
                    <Navigation className="h-3 w-3" />
                    {helper.name} ({helper.floorId})
                  </button>
                ))
              ) : (
                <span style={{ color: 'var(--fp-text-muted)' }}>
                  No free teammates right now
                </span>
              )}
              {helperSearch.focusingCount > 0 && (
                <span className="font-mono text-[11px] text-amber-400">
                  &middot; {helperSearch.focusingCount} focusing (use polite Knock)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="fp-btn inline-flex items-center gap-1 text-[11px] font-mono"
              style={{ color: 'var(--fp-text-muted)' }}
            >
              <X className="h-3 w-3" /> Clear
            </button>
          </div>
        )}
      </div>

      {/* Main Split: Multi-Floor Office Map (Left 8 cols) + Colleague Inspector (Right 4 cols) */}
      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 fp-card p-3 sm:p-5 relative overflow-hidden space-y-2 sm:space-y-3">
          {/* Multi-Floor Selector + View Switcher + Route Telemetry */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto max-w-full">
              <div
                className="inline-flex items-center p-1 rounded-xl border gap-1 shrink-0"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.8)' : '#f1f5f9',
                  borderColor: 'var(--fp-border)',
                }}
                role="tablist"
                aria-label="Select office floor"
              >
                {CAMPUS_FLOORS.map((fl) => {
                  const active = activeFloor === fl.id;
                  const count = INITIAL_COLLEAGUES.filter((c) => c.floorId === fl.id).length;
                  return (
                    <button
                      key={fl.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveFloor(fl.id)}
                      className="fp-btn px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      style={{
                        background: active
                          ? isDark
                            ? 'rgba(34, 211, 238, 0.16)'
                            : '#ffffff'
                          : 'transparent',
                        color: active ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                      }}
                    >
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden">{fl.id}</span>
                      <span className="hidden sm:inline">{fl.label}</span>
                      <span className="font-mono text-[10px] opacity-75">({count})</span>
                      {fl.id === USER_HOME_FLOOR && geofence.monitoringActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" title="Your floor" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setMapStyle((s) => (s === 'office' ? 'blueprint' : 'office'))}
                className="fp-btn inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1.5 rounded-lg border whitespace-nowrap shrink-0"
                style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--fp-cyan)' }} />
                <span className="hidden sm:inline">{mapStyle === 'office' ? 'Office View' : 'Blueprint'}</span>
                <span className="sm:hidden">{mapStyle === 'office' ? 'Office' : 'Grid'}</span>
              </button>
            </div>

            {geofence.monitoringActive && route.steps > 0 ? (
              <div
                className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono px-2.5 py-1 rounded-full whitespace-nowrap"
                style={{ background: 'var(--fp-accent-soft)', color: 'var(--fp-cyan)' }}
              >
                <Footprints className="h-3.5 w-3.5 shrink-0" />
                <span className="tabular-nums">
                  {route.distanceMeters}m &middot; ~{route.etaSeconds + (isCrossFloor ? 20 : 0)}s
                  {isCrossFloor ? ` (Lift)` : ''}
                </span>
              </div>
            ) : (
              <span className="hidden sm:inline text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                {currentFloorMeta.subtitle}
              </span>
            )}
          </div>

          {/* Cross-Floor Elevator Handoff Banner */}
          {geofence.monitoringActive && isCrossFloor && selectedColleague && (
            <div
              className="px-3.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                background: 'rgba(34, 211, 238, 0.08)',
                borderColor: 'rgba(34, 211, 238, 0.28)',
              }}
            >
              <span className="inline-flex items-center gap-2">
                <ArrowUpDown className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span>
                  <strong>Cross-Floor Route:</strong> You are on <strong>{USER_HOME_FLOOR}</strong>{' '}
                  &rarr; {selectedColleague.name.split(' ')[0]} is on{' '}
                  <strong style={{ color: 'var(--fp-cyan)' }}>{selectedColleague.floorId}</strong>{' '}
                  (Take East Elevator Core, +20s)
                </span>
              </span>

              <button
                type="button"
                onClick={() =>
                  setActiveFloor(
                    activeFloor === USER_HOME_FLOOR ? selectedColleague.floorId : USER_HOME_FLOOR,
                  )
                }
                className="fp-btn px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border"
                style={{ borderColor: 'rgba(34, 211, 238, 0.4)', color: 'var(--fp-cyan)' }}
              >
                {activeFloor === USER_HOME_FLOOR
                  ? `View ${selectedColleague.floorId} Arrival ›`
                  : `View ${USER_HOME_FLOOR} Departure ›`}
              </button>
            </div>
          )}

          {/* Live Self-Status Bar + Keyboard Walking Hint (Single Swipeable Row on Mobile) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto sm:flex-wrap max-w-full pb-0.5">
              <span className="font-mono uppercase shrink-0" style={{ color: 'var(--fp-text-muted)' }}>
                Aura:
              </span>
              {SELF_STATUS_CHOICES.map((st) => {
                const active = selfStatus === st.id;
                const meta = STATUS_META[st.id];
                return (
                  <button
                    key={`self-${st.id}`}
                    type="button"
                    onClick={() => updateSelfPresence(st.id, selfStatusNote)}
                    className="fp-btn px-2.5 py-0.5 rounded-full font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    style={{
                      background: active ? meta.bg : 'transparent',
                      borderColor: active ? meta.color : 'var(--fp-border)',
                      color: active ? meta.color : 'var(--fp-text-muted)',
                    }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: meta.color }} />
                    {st.label}
                  </button>
                );
              })}
            </div>

            <span
              className="hidden sm:inline-flex items-center gap-1.5 font-mono"
              style={{ color: isWalking ? 'var(--fp-cyan)' : 'var(--fp-text-muted)' }}
            >
              <Keyboard className="h-3.5 w-3.5" />
              {isWalking ? 'Walking along A* route...' : 'Click tile or use WASD / Arrows'}
            </span>
          </div>

          {/* Screen-reader live aura announcement & semantic floor directory */}
          <div className="sr-only" role="status" aria-live="polite">
            Your current floor is {currentFloorMeta.label}. Your aura status is{' '}
            {STATUS_META[selfStatus]?.label ?? selfStatus}.
            {selfStatus === 'QUIET_RECHARGE'
              ? ' Quiet Break enabled — colleagues are notified not to nudge.'
              : ''}
          </div>
          <nav
            aria-label={`${currentFloorMeta.label} accessible room and colleague directory`}
            className="sr-only"
          >
            <ul>
              {OFFICE_ROOMS.map((room) => (
                <li key={`sr-room-${room.id}`}>{room.name}</li>
              ))}
              {filteredColleagues.map((col) => (
                <li key={`sr-col-${col.id}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(col.id)}
                  >
                    {col.name} ({col.role}, status {STATUS_META[col.status]?.label ?? col.status})
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Product-Grade Scandinavian Walnut / Light Oak Top-Down Office Canvas */}
          <div
            className="relative rounded-2xl overflow-hidden border"
            style={{
              borderColor: 'var(--fp-border)',
              background: mapStyle === 'office' ? (isDark ? '#26211c' : '#e4d5c0') : '#050814',
            }}
          >
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`Interactive ${currentFloorMeta.label} top-down corporate office map`}
            >
              <defs>
                {/* Calibrated Architectural Walnut (Dark Mode) / Warm Oak (Light Mode) */}
                <pattern id="fpArchWood" width="72" height="18" patternUnits="userSpaceOnUse">
                  <rect width="72" height="18" fill={isDark ? '#2c2620' : '#e6d7c3'} />
                  <rect width="72" height="9" fill={isDark ? '#27211c' : '#dfd0ba'} />
                  <line x1="0" y1="9" x2="72" y2="9" stroke={isDark ? '#1e1915' : '#ccb99e'} strokeWidth="0.8" />
                  <line x1="0" y1="18" x2="72" y2="18" stroke={isDark ? '#1e1915' : '#ccb99e'} strokeWidth="0.8" />
                  <line x1="36" y1="0" x2="36" y2="9" stroke={isDark ? '#1e1915' : '#ccb99e'} strokeWidth="0.7" />
                  <line x1="18" y1="9" x2="18" y2="18" stroke={isDark ? '#1e1915' : '#ccb99e'} strokeWidth="0.7" />
                </pattern>

                <pattern id="fpLoungeCarpet" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill={isDark ? '#1e293b' : '#cbd5e1'} />
                  <rect width="4" height="4" fill={isDark ? '#172033' : '#c2cddb'} />
                  <rect x="4" y="4" width="4" height="4" fill={isDark ? '#172033' : '#c2cddb'} />
                </pattern>

                <pattern id="fpStoneTile" width="18" height="18" patternUnits="userSpaceOnUse">
                  <rect width="18" height="18" fill={isDark ? '#1f242d' : '#e2e8f0'} />
                  <rect width="9" height="9" fill={isDark ? '#1a1f27' : '#d8e0ea'} />
                  <rect x="9" y="9" width="9" height="9" fill={isDark ? '#1a1f27' : '#d8e0ea'} />
                </pattern>

                <filter id="fpRouteGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {mapStyle === 'office' ? (
                <>
                  {/* Base Calibrated Architectural Wood Floor */}
                  <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="url(#fpArchWood)" />

                  {/* Room-Specific Architectural Floor Zones */}
                  <rect x={15 * TILE_PX} y={1 * TILE_PX} width={4 * TILE_PX} height={4 * TILE_PX} fill="url(#fpStoneTile)" />
                  <rect
                    x={1.4 * TILE_PX}
                    y={9.4 * TILE_PX}
                    width={5.2 * TILE_PX}
                    height={3.2 * TILE_PX}
                    rx="10"
                    fill="url(#fpLoungeCarpet)"
                    stroke={isDark ? 'rgba(56, 189, 248, 0.25)' : '#94a3b8'}
                    strokeWidth="1.4"
                  />
                  <rect
                    x={14.4 * TILE_PX}
                    y={9.4 * TILE_PX}
                    width={4.2 * TILE_PX}
                    height={3.2 * TILE_PX}
                    rx="8"
                    fill="url(#fpStoneTile)"
                    opacity="0.85"
                  />

                  {/* Walkable Floor Hit Targets */}
                  {grid.map((row, y) =>
                    row.map((tile, x) => {
                      if (tile !== 0) return null;
                      return (
                        <rect
                          key={`walk-${x}-${y}`}
                          x={x * TILE_PX}
                          y={y * TILE_PX}
                          width={TILE_PX}
                          height={TILE_PX}
                          fill="transparent"
                          stroke={isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.05)'}
                          strokeWidth="0.5"
                          className={
                            geofence.monitoringActive && activeFloor === USER_HOME_FLOOR
                              ? 'cursor-pointer hover:fill-cyan-400/15'
                              : ''
                          }
                          onClick={() => handleTileClick({ x, y })}
                        />
                      );
                    }),
                  )}

                  {/* Sleek 2.5D Slate Architectural Walls + Cyan Trim */}
                  {grid.map((row, y) =>
                    row.map((tile, x) => {
                      const px = x * TILE_PX;
                      const py = y * TILE_PX;
                      if (tile === 1) {
                        return (
                          <g key={`wall-${x}-${y}`} className="pointer-events-none">
                            <rect x={px} y={py + 3} width={TILE_PX} height={TILE_PX} fill="rgba(0,0,0,0.28)" />
                            <rect x={px} y={py} width={TILE_PX} height={TILE_PX - 9} fill={isDark ? '#1e293b' : '#475569'} stroke={isDark ? '#0f172a' : '#334155'} strokeWidth="0.6" />
                            <rect x={px} y={py + TILE_PX - 9} width={TILE_PX} height="9" fill={isDark ? '#334155' : '#cbd5e1'} />
                            <rect x={px} y={py + TILE_PX - 5} width={TILE_PX} height="2.2" fill="#38bdf8" opacity="0.85" />
                          </g>
                        );
                      }
                      if (tile === 2) {
                        return (
                          <g key={`glass-${x}-${y}`} className="pointer-events-none">
                            <rect
                              x={px + 2}
                              y={py + 2}
                              width={TILE_PX - 4}
                              height={TILE_PX - 4}
                              rx="3"
                              fill="rgba(56, 189, 248, 0.18)"
                              stroke="#38bdf8"
                              strokeWidth="1.2"
                            />
                            <line x1={px + 6} y1={py + 8} x2={px + TILE_PX - 6} y2={py + TILE_PX - 8} stroke="#e0f2fe" strokeWidth="1" opacity="0.45" />
                          </g>
                        );
                      }
                      return null;
                    }),
                  )}

                  {/* Architectural Furniture (Cohesive Walnut, Slate & Frosted Glass) */}
                  {/* Top-Left Pod Workstations */}
                  <g className="pointer-events-none">
                    <rect x={3 * TILE_PX + 2} y={2 * TILE_PX + 4} width={2 * TILE_PX - 4} height={TILE_PX - 8} rx="5" fill="#443830" stroke="#1e293b" strokeWidth="1.3" />
                    <rect x={3 * TILE_PX + 10} y={2 * TILE_PX + 10} width="16" height="11" rx="2" fill="#090d16" stroke="#22d3ee" strokeWidth="1" />
                    <rect x={4 * TILE_PX + 10} y={2 * TILE_PX + 10} width="16" height="11" rx="2" fill="#090d16" stroke="#38bdf8" strokeWidth="1" />
                    <rect x={3 * TILE_PX + 11} y={1 * TILE_PX + 26} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                    <rect x={4 * TILE_PX + 11} y={1 * TILE_PX + 26} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                  </g>

                  {/* Top-Center Conference / Townhall Glass Table */}
                  <g className="pointer-events-none">
                    <rect x={10 * TILE_PX - 4} y={2 * TILE_PX + 2} width={2 * TILE_PX + 8} height={TILE_PX + 2} rx="6" fill="rgba(186, 230, 253, 0.24)" stroke="#38bdf8" strokeWidth="1.6" />
                    <rect x={10 * TILE_PX + 6} y={1 * TILE_PX + 26} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                    <rect x={11 * TILE_PX + 12} y={1 * TILE_PX + 26} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                    <rect x={10 * TILE_PX + 6} y={3 * TILE_PX + 6} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                    <rect x={11 * TILE_PX + 12} y={3 * TILE_PX + 6} width="14" height="9" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="1" />
                  </g>

                  {/* Top-Right Pantry / Terrace Bar */}
                  <g className="pointer-events-none">
                    <rect x={15 * TILE_PX + 6} y={1 * TILE_PX + 6} width={2.8 * TILE_PX} height="22" rx="4" fill="#334155" stroke="#0f172a" strokeWidth="1.3" />
                    <rect x={15 * TILE_PX + 16} y={1 * TILE_PX + 10} width="20" height="14" rx="2.5" fill="#f59e0b" opacity="0.9" />
                    <rect x={16 * TILE_PX + 22} y={1 * TILE_PX + 9} width="18" height="15" rx="2.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
                  </g>

                  {/* Bottom-Left Lounge Sofa + Round Table */}
                  <g className="pointer-events-none">
                    <rect x={3 * TILE_PX - 4} y={10 * TILE_PX - 2} width={2.4 * TILE_PX} height="15" rx="5" fill="#475569" stroke="#1e293b" strokeWidth="1.3" />
                    <rect x={3 * TILE_PX - 4} y={10 * TILE_PX - 2} width="15" height={1.4 * TILE_PX} rx="5" fill="#475569" stroke="#1e293b" strokeWidth="1.3" />
                    <rect x={4.9 * TILE_PX + 2} y={10 * TILE_PX - 2} width="15" height={1.4 * TILE_PX} rx="5" fill="#475569" stroke="#1e293b" strokeWidth="1.3" />
                    <rect x={3.6 * TILE_PX} y={10 * TILE_PX + 1} width="10" height="8" rx="2" fill="#f59e0b" opacity="0.85" />
                    <rect x={4.4 * TILE_PX} y={10 * TILE_PX + 1} width="10" height="8" rx="2" fill="#38bdf8" opacity="0.85" />
                    <circle cx={4.2 * TILE_PX} cy={11.1 * TILE_PX} r="9.5" fill="#2c2620" stroke="#64748b" strokeWidth="1.2" />
                  </g>

                  {/* Bottom-Center Workstation */}
                  <g className="pointer-events-none">
                    <rect x={10 * TILE_PX + 2} y={10 * TILE_PX + 4} width={TILE_PX + 16} height={TILE_PX - 8} rx="5" fill="#443830" stroke="#1e293b" strokeWidth="1.3" />
                    <rect x={10 * TILE_PX + 16} y={10 * TILE_PX + 10} width="18" height="11" rx="2" fill="#090d16" stroke="#38bdf8" strokeWidth="1" />
                  </g>

                  {/* Bottom-Right Reception / Wellness Counter */}
                  <g className="pointer-events-none">
                    <rect x={15 * TILE_PX} y={10 * TILE_PX - 4} width={2.5 * TILE_PX} height="16" rx="5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.3" />
                    <rect x={15.8 * TILE_PX} y={10 * TILE_PX} width="26" height="8" rx="2" fill="#10b981" opacity="0.9" />
                  </g>

                  {/* Potted Greenery */}
                  <PottedPlant x={1.5 * TILE_PX} y={1.5 * TILE_PX} />
                  <PottedPlant x={6.4 * TILE_PX} y={4.3 * TILE_PX} />
                  <PottedPlant x={8.5 * TILE_PX} y={1.5 * TILE_PX} />
                  <PottedPlant x={18.4 * TILE_PX} y={4.3 * TILE_PX} />
                  <PottedPlant x={1.6 * TILE_PX} y={9.5 * TILE_PX} />
                  <PottedPlant x={18.4 * TILE_PX} y={9.5 * TILE_PX} />

                  {/* Optional Fog-of-War Explorer Shroud for Unvisited Rooms */}
                  {fogOfWarEnabled &&
                    floorRooms
                      .filter((room) => !visitedRooms.includes(room.id))
                      .map((room) => (
                        <g key={`fog-${room.id}`} className="pointer-events-none">
                          <rect
                            x={room.bounds.x * TILE_PX + 2}
                            y={room.bounds.y * TILE_PX + 2}
                            width={room.bounds.w * TILE_PX - 4}
                            height={room.bounds.h * TILE_PX - 4}
                            rx="10"
                            fill="rgba(5, 8, 20, 0.78)"
                            stroke="rgba(148, 163, 184, 0.25)"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={(room.bounds.x + room.bounds.w / 2) * TILE_PX}
                            y={(room.bounds.y + room.bounds.h / 2) * TILE_PX}
                            textAnchor="middle"
                            fill="#94a3b8"
                            fontSize="9"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            UNDISCOVERED · WALK IN
                          </text>
                        </g>
                      ))}

                  {/* Room Pill Badges */}
                  {floorRooms.map((room) => (
                    <g
                      key={`badge-${room.id}`}
                      transform={`translate(${room.bounds.x * TILE_PX + 8}, ${room.bounds.y * TILE_PX + 6})`}
                      className="pointer-events-none"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={room.shortLabel.length * 6.2 + 14}
                        height="16"
                        rx="5"
                        fill="rgba(5, 8, 20, 0.80)"
                        stroke="rgba(148, 163, 184, 0.25)"
                        strokeWidth="0.7"
                      />
                      <text
                        x="7"
                        y="11"
                        fill="#e2e8f0"
                        fontSize="8.3"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {room.shortLabel}
                      </text>
                    </g>
                  ))}
                </>
              ) : (
                <>
                  {/* Tactical Blueprint Mode */}
                  {grid.map((row, y) =>
                    row.map((tile, x) => {
                      const px = x * TILE_PX;
                      const py = y * TILE_PX;
                      if (tile === 0) {
                        return (
                          <rect
                            key={`bp-${x}-${y}`}
                            x={px}
                            y={py}
                            width={TILE_PX}
                            height={TILE_PX}
                            fill={y === 6 || y === 7 ? 'rgba(30, 41, 59, 0.35)' : 'rgba(15, 23, 42, 0.45)'}
                            stroke="rgba(148, 163, 184, 0.1)"
                            strokeWidth="0.75"
                            className={
                              geofence.monitoringActive && activeFloor === USER_HOME_FLOOR
                                ? 'cursor-pointer'
                                : ''
                            }
                            onClick={() => handleTileClick({ x, y })}
                          />
                        );
                      }
                      return (
                        <rect
                          key={`bp-w-${x}-${y}`}
                          x={px + 2}
                          y={py + 2}
                          width={TILE_PX - 4}
                          height={TILE_PX - 4}
                          rx="4"
                          fill={tile === 2 ? 'rgba(56, 189, 248, 0.16)' : '#1e293b'}
                          stroke="rgba(56, 189, 248, 0.3)"
                          strokeWidth="1"
                        />
                      );
                    }),
                  )}
                  {floorRooms.map((room) => (
                    <text
                      key={`bpl-${room.id}`}
                      x={room.bounds.x * TILE_PX + 8}
                      y={room.bounds.y * TILE_PX + 16}
                      fill="rgba(148, 163, 184, 0.85)"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      className="pointer-events-none"
                    >
                      {room.shortLabel}
                    </text>
                  ))}
                </>
              )}

              {/* Multi-Floor Elevator Core Marker (Clickable! Walk in or click to ride between F1, F4 & F5) */}
              <g
                transform={`translate(${ELEVATOR_POINT.x * TILE_PX + 2}, ${ELEVATOR_POINT.y * TILE_PX + 2})`}
                onClick={() => {
                  if (activeFloor === userFloor) {
                    walkToPoint(ELEVATOR_POINT);
                  }
                }}
                className="cursor-pointer"
              >
                <rect
                  x="0"
                  y="0"
                  width={TILE_PX - 4}
                  height={TILE_PX * 2 - 4}
                  rx="6"
                  fill={isInElevator ? 'rgba(6, 182, 212, 0.25)' : 'rgba(5, 8, 20, 0.88)'}
                  stroke="#22d3ee"
                  strokeWidth={isInElevator ? '2.2' : '1.5'}
                />
                <text
                  x={(TILE_PX - 4) / 2}
                  y="24"
                  textAnchor="middle"
                  fill="#22d3ee"
                  fontSize="7.5"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  LIFT
                </text>
                <text
                  x={(TILE_PX - 4) / 2}
                  y="40"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="7"
                  fontFamily="JetBrains Mono, monospace"
                >
                  F1-F5
                </text>
              </g>

              {/* Animated A* Shortest-Path Trail */}
              {route.path.length > 1 && (
                <g className="pointer-events-none">
                  <polyline
                    points={routePointsAttr}
                    fill="none"
                    stroke="rgba(5, 8, 20, 0.65)"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={routePointsAttr}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="fp-ribbon-anim"
                    filter="url(#fpRouteGlow)"
                  />
                </g>
              )}

              {/* Colleague Sprites on Active Floor */}
              {floorColleagues.map((col, idx) => {
                const cx = col.coords.x * TILE_PX + TILE_PX / 2;
                const cy = col.coords.y * TILE_PX + TILE_PX / 2;
                const meta = STATUS_META[col.status];
                const isSelected = selectedColleague?.id === col.id;
                const isVisible = filteredColleagues.some((f) => f.id === col.id);
                const sharedTopic = matchedPeerTopicMap.get(col.id);

                return (
                  <g key={col.id}>
                    {sharedTopic && (
                      <g transform={`translate(${cx}, ${cy})`} className="pointer-events-none">
                        <circle
                          cx="0"
                          cy="0"
                          r="22"
                          fill="rgba(245, 158, 11, 0.14)"
                          stroke="#f59e0b"
                          strokeWidth="1.8"
                          strokeDasharray="4 3"
                        />
                        <rect
                          x="-24"
                          y="-33"
                          width="48"
                          height="12"
                          rx="6"
                          fill="#f59e0b"
                        />
                        <text
                          x="0"
                          y="-24.5"
                          textAnchor="middle"
                          fontSize="7"
                          fontWeight="800"
                          fill="#050814"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          CO-LEARN
                        </text>
                      </g>
                    )}
                    <OfficeAvatar
                      cx={cx}
                      cy={cy}
                      label={
                        col.status === 'LOGGED_OUT'
                          ? `${col.name.split(' ')[0]} · Out`
                          : col.name.split(' ')[0]
                      }
                      shirtColor={col.avatarGradient[0]}
                      hairColor={HAIR_COLORS[idx % HAIR_COLORS.length]}
                      statusColor={meta.color}
                      isSelected={isSelected}
                      opacity={
                        col.status === 'LOGGED_OUT'
                          ? isVisible
                            ? 0.52
                            : 0.2
                          : col.id.startsWith('live-')
                            ? 1
                            : isVisible
                              ? 1
                              : 0.3
                      }
                      onClick={() => handleSelectColleague(col)}
                    />
                  </g>
                );
              })}

              {/* Live Map-Pinned Culture Beacons (Floor 4) */}
              {activeFloor === 'F4' &&
                beacons.map((b) => {
                  const pt = resolveBeaconCoords(b.location);
                  const bx = pt.x * TILE_PX + TILE_PX / 2;
                  const by = pt.y * TILE_PX + TILE_PX / 2;
                  const accent =
                    b.kind === 'TREATS' ? '#f59e0b' : b.kind === 'COFFEE' ? '#38bdf8' : '#22d3ee';
                  const tag =
                    b.kind === 'TREATS'
                      ? `SWEETS +${b.attendees.length}`
                      : b.kind === 'COFFEE'
                        ? `CHAI +${b.attendees.length}`
                        : `EVENT +${b.attendees.length}`;
                  return (
                    <g
                      key={`map-beacon-${b.id}`}
                      transform={`translate(${bx}, ${by})`}
                      onClick={() => walkToPoint(pt)}
                      className="cursor-pointer"
                    >
                      <circle cx="0" cy="0" r="14" fill={`${accent}26`} stroke={accent} strokeWidth="1.4" strokeDasharray="3 3" />
                      <circle cx="0" cy="0" r="5" fill={accent} />
                      <g transform="translate(0, 19)">
                        <rect
                          x="-30"
                          y="-7"
                          width="60"
                          height="13"
                          rx="6.5"
                          fill="rgba(5, 8, 20, 0.90)"
                          stroke={accent}
                          strokeWidth="0.9"
                        />
                        <text
                          x="0"
                          y="2.2"
                          textAnchor="middle"
                          fill={accent}
                          fontSize="7.2"
                          fontWeight="800"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {tag}
                        </text>
                      </g>
                    </g>
                  );
                })}

              {/* Your Avatar — Smooth 135ms Glide Interpolation, Directional Facing & Subtle Earshot Ring */}
              {geofence.monitoringActive &&
                geofence.deskCoords &&
                activeFloor === userFloor && (() => {
                  const selfPxX = geofence.deskCoords.x * TILE_PX + TILE_PX / 2;
                  const selfPxY = geofence.deskCoords.y * TILE_PX + TILE_PX / 2;
                  const bobY = !prefersReducedMotion && isWalking && walkStepPhase === 1 ? -2 : 0;
                  const chevronPoints =
                    userFacing === 'UP'
                      ? '-4,-22 0,-27 4,-22'
                      : userFacing === 'DOWN'
                        ? '-4,18 0,23 4,18'
                        : userFacing === 'LEFT'
                          ? '-16,-4 -21,0 -16,4'
                          : '16,-4 21,0 16,4';
                  return (
                    <g
                      style={{
                        transform: `translate(${selfPxX}px, ${selfPxY + bobY}px)`,
                        transition: prefersReducedMotion ? 'none' : 'transform 135ms linear',
                      }}
                    >
                      {/* Subtle Office-Quiet Proximity Earshot Radius Ring */}
                      {(isWalking || gameChatOpen || proximityDock.peers.length > 0) && (
                        <circle
                          cx="0"
                          cy="0"
                          r={3.5 * TILE_PX}
                          fill="rgba(34, 211, 238, 0.04)"
                          stroke="rgba(34, 211, 238, 0.28)"
                          strokeWidth="1.2"
                          strokeDasharray="6 5"
                          className="pointer-events-none"
                        />
                      )}
                      {/* Directional Facing Chevron */}
                      <polygon
                        points={chevronPoints}
                        fill="#22d3ee"
                        opacity="0.9"
                        className="pointer-events-none"
                      />
                      <OfficeAvatar
                        cx={0}
                        cy={0}
                        label={`You · ${STATUS_META[selfStatus].label.split(' ')[0]}`}
                        shirtColor={selfStatus === 'OPEN' ? outfitColor : STATUS_META[selfStatus].color}
                        hairColor="#0f172a"
                        statusColor={STATUS_META[selfStatus].color}
                        isSelf
                      />
                      {/* Workplace Companion Pet gliding beside your avatar */}
                      <g transform="translate(18, 8)">
                        <circle
                          cx="0"
                          cy="0"
                          r="7"
                          fill={companion.accent}
                          stroke="#050814"
                          strokeWidth="1.2"
                        />
                        <circle cx="-2.2" cy="-1.2" r="1.1" fill="#050814" />
                        <circle cx="2.2" cy="-1.2" r="1.1" fill="#050814" />
                        <text
                          x="0"
                          y="14"
                          textAnchor="middle"
                          fill={companion.accent}
                          fontSize="7"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {companion.name}
                        </text>
                      </g>
                      {activeHelpFlag && (
                        <g transform="translate(0, -44)">
                          <rect
                            x="-76"
                            y="-14"
                            width="152"
                            height="20"
                            rx="10"
                            fill="#f59e0b"
                            stroke="#050814"
                            strokeWidth="1.2"
                          />
                          <text
                            x="0"
                            y="-1"
                            textAnchor="middle"
                            fill="#050814"
                            fontSize="9"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {activeHelpFlag.topic.slice(0, 22)}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })()}

              {/* Tactile Yellow Desk Sticky Note Pins on SVG Map */}
              {liveColleagues
                .filter((col) => col.floorId === activeFloor)
                .map((col) => {
                  const count = getActiveNotesForColleague(stickyNotes, col.id).length;
                  if (count === 0) return null;
                  const nx = col.coords.x * TILE_PX + TILE_PX - 6;
                  const ny = col.coords.y * TILE_PX + 2;
                  return (
                    <g key={`sticky-pin-${col.id}`} transform={`translate(${nx}, ${ny})`}>
                      <rect
                        x="-6"
                        y="-6"
                        width="13"
                        height="13"
                        rx="2.5"
                        fill="#fde047"
                        stroke="#713f12"
                        strokeWidth="1"
                      />
                      <text
                        x="0.5"
                        y="3.5"
                        textAnchor="middle"
                        fill="#713f12"
                        fontSize="8"
                        fontWeight="800"
                      >
                        {count}
                      </text>
                    </g>
                  );
                })}
              {/* Floating RPG Speech Bubbles (Self + Nearby Reacting Colleagues) */}
              {speechBubbles.map((bubble) => {
                let bx = 0;
                let by = 0;
                if (bubble.actorId === 'SELF') {
                  if (!geofence.monitoringActive || !geofence.deskCoords || activeFloor !== userFloor) {
                    return null;
                  }
                  bx = geofence.deskCoords.x * TILE_PX + TILE_PX / 2;
                  by = geofence.deskCoords.y * TILE_PX - 38;
                } else {
                  const col = liveColleagues.find(
                    (c) => c.id === bubble.actorId && c.floorId === activeFloor,
                  );
                  if (!col) return null;
                  bx = col.coords.x * TILE_PX + TILE_PX / 2;
                  by = col.coords.y * TILE_PX - 38;
                }
                const shortText = bubble.text.length > 36 ? `${bubble.text.slice(0, 35)}…` : bubble.text;
                const boxW = Math.max(92, shortText.length * 5.6 + 22);
                const clampedX = Math.max(boxW / 2 + 8, Math.min(SVG_W - boxW / 2 - 8, bx));
                const clampedY = Math.max(24, by);
                return (
                  <g
                    key={`bubble-${bubble.actorId}`}
                    transform={`translate(${clampedX}, ${clampedY})`}
                    className="pointer-events-none"
                  >
                    <rect
                      x={-boxW / 2}
                      y="-14"
                      width={boxW}
                      height="22"
                      rx="11"
                      fill="rgba(5, 8, 20, 0.96)"
                      stroke={bubble.accent}
                      strokeWidth="1.4"
                    />
                    <path
                      d="M -4 8 L 0 13 L 4 8 Z"
                      fill={bubble.accent}
                    />
                    <text
                      x="0"
                      y="0.5"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="8.8"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {shortText}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Room Discovered RPG Toast */}
            {discoveryToast && (
              <div
                className="pointer-events-none z-20 absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full border text-xs font-mono font-bold shadow-xl backdrop-blur-md whitespace-nowrap"
                style={{
                  background: isDark ? 'rgba(6, 20, 26, 0.96)' : 'rgba(236, 253, 245, 0.97)',
                  borderColor: 'rgba(52, 211, 153, 0.7)',
                  color: isDark ? '#6ee7b7' : '#047857',
                }}
              >
                {discoveryToast}
              </div>
            )}

            {/* Collapsible Cooperative Quest Tracker HUD (Top-Right inside Map) */}
            {geofence.monitoringActive && questHudOpen && (
              <div
                className="hidden md:block z-20 absolute top-3 right-3 w-60 p-3 rounded-xl border backdrop-blur-md shadow-xl space-y-2"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.96)' : 'rgba(255, 255, 255, 0.98)',
                  borderColor: 'var(--fp-border)',
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="font-bold text-cyan-400">
                    CO-OP QUESTS ({completedQuestsCount}/{activeGameQuests.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuestHudOpen(false)}
                    aria-label="Hide quest tracker"
                    className="text-slate-400 hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {activeGameQuests.map((q) => (
                    <div key={q.id} className="text-[11px] leading-tight">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={q.completed ? 'line-through text-emerald-400 font-semibold' : 'font-semibold'}
                        >
                          {q.title}
                        </span>
                        <span className="font-mono text-[10px]" style={{ color: 'var(--fp-text-muted)' }}>
                          {q.current}/{q.target}
                        </span>
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--fp-text-muted)' }}>
                        {q.hint}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* In-Game Interactive Room Portal (Press E or Click!) */}
            {currentRoomPortal && !isInElevator && !ridingLiftLabel && (
              <div
                className="z-20 absolute bottom-3 left-3 max-w-[calc(100%-24px)] p-2.5 pl-3.5 rounded-xl border backdrop-blur-md shadow-xl flex flex-wrap items-center gap-2.5"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.96)' : 'rgba(255, 255, 255, 0.98)',
                  borderColor: 'rgba(34, 211, 238, 0.55)',
                }}
              >
                <span className="text-xs font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                  In <strong style={{ color: 'var(--fp-text)' }}>{currentRoomPortal.roomLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={triggerRoomPortalAction}
                  className="fp-btn fp-pill-cta px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <kbd className="px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px]">E</kbd>
                  {currentRoomPortal.ctaLabel} &rarr;
                </button>
              </div>
            )}

            {/* In-Game Elevator Floor Picker (Appears when avatar steps into LIFT F1-F5 or during lift ride) */}
            {(isInElevator || ridingLiftLabel) && geofence.monitoringActive && (
              <div
                className="z-20 absolute bottom-3 right-3 max-w-[calc(100%-24px)] p-3 rounded-xl border backdrop-blur-md shadow-xl flex flex-wrap items-center gap-2"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.96)' : 'rgba(255, 255, 255, 0.98)',
                  borderColor: 'rgba(34, 211, 238, 0.55)',
                }}
              >
                {ridingLiftLabel ? (
                  <span className="text-xs font-mono font-semibold text-cyan-400 inline-flex items-center gap-2 px-2">
                    <ArrowUpDown className="h-3.5 w-3.5 animate-pulse" />
                    {ridingLiftLabel}
                  </span>
                ) : (
                  <>
                    <span className="text-[11px] font-mono font-semibold text-cyan-400 inline-flex items-center gap-1.5">
                      <ArrowUpDown className="h-3.5 w-3.5" />
                      East Lift:
                    </span>
                    {CAMPUS_FLOORS.map((fl) => (
                      <button
                        key={`lift-btn-${fl.id}`}
                        type="button"
                        onClick={() => rideElevatorToFloor(fl.id)}
                        className="fp-btn px-2.5 py-1 rounded-lg text-xs font-mono font-bold border"
                        style={{
                          background: fl.id === userFloor ? 'var(--fp-accent-soft)' : 'transparent',
                          borderColor: fl.id === userFloor ? 'var(--fp-cyan)' : 'var(--fp-border)',
                          color: fl.id === userFloor ? 'var(--fp-cyan)' : 'var(--fp-text)',
                        }}
                      >
                        {fl.id}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}

            {/* Off-Campus Privacy Shield Overlay */}
            {!geofence.monitoringActive && (
              <div
                className="z-30 absolute inset-0 flex items-center justify-center p-6 backdrop-blur-md"
                style={{ background: isDark ? 'rgba(5, 8, 20, 0.90)' : 'rgba(248, 250, 252, 0.94)' }}
              >
                <div className="fp-card max-w-md p-6 text-center space-y-4">
                  <div className="mx-auto h-12 w-12 rounded-2xl flex items-center justify-center bg-amber-500/15 border border-amber-500/35">
                    <WifiOff className="h-6 w-6 text-amber-400" />
                  </div>
                  <h3 className="font-display font-bold text-lg">
                    Off-Campus Privacy Shield Active
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
                    You left the office Wi-Fi / 180m geofence. FloorPulse immediately stopped
                    presence monitoring and wiped your desk coordinates to{' '}
                    <code className="font-mono">null</code>. Zero off-hours tracking.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={enterOfficeGeofence}
                      className="fp-btn fp-pill-cta px-4 py-2 rounded-full text-xs font-semibold"
                    >
                      Reconnect Office Wi-Fi
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('commute')}
                      className="fp-btn px-4 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
                      style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                    >
                      <Car className="h-3.5 w-3.5 text-emerald-400" />
                      Open Safe Commute
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Playable Map HUD Dock: Proximity Earshot Bar, Enter-to-Chat, Emotes & Fog-of-War */}
          {geofence.monitoringActive && (
            <div
              className="rounded-xl border p-3 space-y-2.5"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.78)' : '#f8fafc',
                borderColor: gameChatOpen ? 'rgba(34, 211, 238, 0.6)' : 'var(--fp-border)',
              }}
            >
              {/* Auto-Proximity Bar (Appears Whenever Teammates Are Within Earshot) */}
              {proximityDock.primaryPeer && (
                <div
                  className="rounded-lg border px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  style={{
                    background: isDark ? 'rgba(8, 24, 38, 0.92)' : 'rgba(224, 242, 254, 0.85)',
                    borderColor: 'rgba(34, 211, 238, 0.42)',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
                    <span style={{ color: 'var(--fp-text)' }}>
                      In earshot:{' '}
                      <strong style={{ color: 'var(--fp-cyan)' }}>
                        {proximityDock.primaryPeer.name.split(' ')[0]}
                      </strong>
                      {proximityDock.peers.length > 1
                        ? ` +${proximityDock.peers.length - 1} more`
                        : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const cmd = proximityDock.whisperCommand;
                        setGameChatOpen(true);
                        setGameChatInput(cmd);
                        const inputEl = gameChatInputRef.current;
                        if (inputEl) {
                          inputEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          inputEl.focus();
                          window.setTimeout(() => {
                            inputEl.focus();
                            inputEl.setSelectionRange(cmd.length, cmd.length);
                          }, 20);
                        }
                      }}
                      className="fp-btn px-2 py-0.5 rounded border font-mono text-[10px]"
                      style={{
                        background: gameChatInput.startsWith('/w ') ? 'rgba(192, 132, 252, 0.22)' : 'transparent',
                        borderColor: 'rgba(192, 132, 252, 0.55)',
                        color: '#c084fc',
                      }}
                    >
                      [Tab] Whisper {proximityDock.primaryPeer.name.split(' ')[0]}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!proximityDock.primaryPeer) return;
                        setSelectedId(proximityDock.primaryPeer.id);
                        openQuickChat(proximityDock.primaryPeer.id, 'Nearby Floor Chat');
                      }}
                      className="fp-btn px-2 py-0.5 rounded border font-mono text-[10px]"
                      style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: 'var(--fp-cyan)' }}
                    >
                      [C] Direct Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const peerFirst = proximityDock.primaryPeer?.name.split(' ')[0] ?? 'team';
                        setCollectiveHelps((c) => c + 1);
                        spawnSpeechBubble('SELF', session.userName.split(' ')[0], `Shared runbook with ${peerFirst}!`, '#10b981');
                        appendProximityLog({
                          kind: 'SYSTEM',
                          author: 'Unblock',
                          text: `Shared quick runbook with ${peerFirst} · Team Plant grew!`,
                        });
                      }}
                      className="fp-btn px-2 py-0.5 rounded border font-mono text-[10px]"
                      style={{ borderColor: 'rgba(52, 211, 153, 0.5)', color: '#34d399' }}
                    >
                      Share Runbook (+Sprout)
                    </button>
                  </div>
                </div>
              )}
              {/* Compact 3-Line Proximity & Whisper Feed */}
              <div className="space-y-1 text-[11px] font-mono" aria-live="polite">
                {proximityFeed.slice(-3).map((entry) => (
                  <div key={entry.id} className="flex items-baseline gap-2 truncate">
                    <span
                      className="font-bold shrink-0"
                      style={{
                        color:
                          entry.kind === 'WHISPER'
                            ? '#c084fc'
                            : entry.kind === 'EMOTE'
                              ? '#38bdf8'
                              : entry.kind === 'SYSTEM'
                                ? '#34d399'
                                : '#22d3ee',
                      }}
                    >
                      [{entry.author}]
                    </span>
                    <span className="truncate" style={{ color: 'var(--fp-text)' }}>
                      {entry.text}
                    </span>
                    {entry.meta && (
                      <span className="text-[10px] shrink-0" style={{ color: 'var(--fp-text-muted)' }}>
                        ({entry.meta})
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Enter-to-Chat Form + Emote Hotkeys + Fog-of-War & Quest Toggles */}
              <div className="flex flex-col xl:flex-row xl:items-center gap-2">
                <form onSubmit={handleGameChatSubmit} className="flex-1 flex items-center gap-2">
                  <div className="relative flex-1">
                    <kbd
                      className="hidden sm:inline-block absolute left-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono border pointer-events-none"
                      style={{
                        background: isDark ? 'rgba(15, 23, 42, 0.9)' : '#e2e8f0',
                        borderColor: 'var(--fp-border)',
                        color: 'var(--fp-cyan)',
                      }}
                    >
                      Enter
                    </kbd>
                    <input
                      ref={gameChatInputRef}
                      type="text"
                      value={gameChatInput}
                      onFocus={() => setGameChatOpen(true)}
                      onChange={(e) => setGameChatInput(e.target.value)}
                      placeholder='Press Enter to chat nearby · /w priya msg · /help IAM · /sit'
                      aria-label="In-game proximity chat and slash commands"
                      className="w-full sm:pl-16 pl-3 pr-3 py-1.5 rounded-lg text-xs border outline-none"
                      style={{
                        background: gameChatInput.startsWith('/w ')
                          ? isDark
                            ? 'rgba(59, 7, 100, 0.45)'
                            : 'rgba(243, 232, 255, 0.95)'
                          : isDark
                            ? 'rgba(11, 16, 34, 0.9)'
                            : '#ffffff',
                        borderColor: gameChatInput.startsWith('/w ')
                          ? '#c084fc'
                          : gameChatOpen
                            ? 'var(--fp-cyan)'
                            : 'var(--fp-border)',
                        color: 'var(--fp-text)',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="fp-btn fp-pill-cta px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0"
                  >
                    Say
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-1.5">
                  {GAME_EMOTES.map((em) => (
                    <button
                      key={`emote-${em.key}`}
                      type="button"
                      onClick={() => triggerGameEmote(em)}
                      title={`Hotkey ${em.key}: ${em.bubbleText}`}
                      className="fp-btn px-2 py-1 rounded-lg text-[11px] font-mono border inline-flex items-center gap-1"
                      style={{
                        borderColor: 'var(--fp-border)',
                        color: 'var(--fp-text)',
                      }}
                    >
                      <span style={{ color: em.accent }}>{em.key}</span>
                      <span>{em.label}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setFogOfWarEnabled((f) => !f)}
                    className="fp-btn px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                    style={{
                      background: fogOfWarEnabled ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: fogOfWarEnabled ? 'var(--fp-cyan)' : 'var(--fp-border)',
                      color: fogOfWarEnabled ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                    }}
                  >
                    Fog: {fogOfWarEnabled ? 'ON' : 'OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setQuestHudOpen((q) => !q)}
                    className="fp-btn px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                    style={{
                      background: questHudOpen ? 'rgba(16, 185, 129, 0.14)' : 'transparent',
                      borderColor: questHudOpen ? 'rgba(16, 185, 129, 0.45)' : 'var(--fp-border)',
                      color: questHudOpen ? '#34d399' : 'var(--fp-text-muted)',
                    }}
                  >
                    Quests {completedQuestsCount}/{activeGameQuests.length}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Map Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Deep Focus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Coffee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Sweets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Carpool
              </span>
            </div>
            <span className="font-mono">3 Floors &middot; Multi-Floor A* + Lift</span>
          </div>
        </div>

        {/* Right: Selected Colleague Inspector & All-Floor Directory */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          {selectedColleague && (
            <div className="fp-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-11 w-11 rounded-2xl flex items-center justify-center font-display font-bold text-white text-sm shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${selectedColleague.avatarGradient[0]}, ${selectedColleague.avatarGradient[1]})`,
                    }}
                  >
                    {selectedColleague.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base truncate">
                      {selectedColleague.name}
                    </h3>
                    <p className="text-xs truncate" style={{ color: 'var(--fp-text-muted)' }}>
                      {selectedColleague.role} &middot; {selectedColleague.floorId}
                    </p>
                  </div>
                </div>

                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                  style={{
                    background: STATUS_META[selectedColleague.status].bg,
                    color: STATUS_META[selectedColleague.status].color,
                  }}
                >
                  {STATUS_META[selectedColleague.status].label}
                </span>
              </div>

              <div
                className="p-3 rounded-xl text-xs leading-relaxed border"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.6)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                }}
              >
                <div className="flex items-center gap-1.5 font-semibold mb-1">
                  {selectedColleague.status === 'TREATS' ? (
                    <Cookie className="h-3.5 w-3.5 text-amber-400" />
                  ) : selectedColleague.status === 'COFFEE' ? (
                    <Coffee className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                  <span>Live Floor Status</span>
                </div>
                <p style={{ color: 'var(--fp-text-muted)' }}>{selectedColleague.statusNote}</p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selectedColleague.skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setQuery(skill)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                    style={{
                      borderColor: 'var(--fp-border)',
                      color: 'var(--fp-text-muted)',
                    }}
                  >
                    #{skill}
                  </button>
                ))}
              </div>

              <div
                className="grid grid-cols-3 gap-2 pt-3 border-t text-center"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <div>
                  <div className="font-display font-bold text-base tabular-nums">
                    {geofence.monitoringActive ? `${route.distanceMeters}m` : '—'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Segment
                  </div>
                </div>
                <div>
                  <div className="font-display font-bold text-base tabular-nums">
                    {geofence.monitoringActive
                      ? `~${route.etaSeconds + (isCrossFloor ? 20 : 0)}s`
                      : '—'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Total ETA
                  </div>
                </div>
                <div>
                  <div className="font-display font-bold text-base truncate">
                    {selectedColleague.floorId}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Floor
                  </div>
                </div>
              </div>

              <div className="pt-1 flex gap-2">
                {selectedColleague.status === 'LOGGED_OUT' ? (
                  <div
                    className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
                    style={{
                      borderColor: 'rgba(100, 116, 139, 0.45)',
                      background: 'rgba(100, 116, 139, 0.12)',
                      color: '#94a3b8',
                    }}
                  >
                    <WifiOff className="h-4 w-4 shrink-0" />
                    Logged Out · Fades in 3m (Leave Note)
                  </div>
                ) : selectedColleague.status === 'QUIET_RECHARGE' ? (
                  <div
                    className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
                    style={{
                      borderColor: 'rgba(167, 139, 250, 0.45)',
                      background: 'rgba(167, 139, 250, 0.12)',
                      color: '#c4b5fd',
                    }}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    Quiet Break · Do Not Nudge
                  </div>
                ) : selectedColleague.status === 'DEEP_FOCUS' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const knock = createSilentKnock(
                        selectedColleague.id,
                        session.userName,
                        query || 'Quick question when you are free',
                      );
                      setSilentKnocks((prev) => [knock, ...prev]);
                      setCollectiveHelps((c) => c + 1);
                      handleSendPing(selectedColleague);
                    }}
                    className="fp-btn flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
                    style={{
                      borderColor: 'rgba(245, 158, 11, 0.45)',
                      background: 'rgba(245, 158, 11, 0.12)',
                      color: '#fbbf24',
                    }}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    {silentKnocks.some((k) => k.targetColleagueId === selectedColleague.id)
                      ? 'Knock Queued (Waits Until Free)'
                      : 'Polite Knock (Wait Until Free)'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleSendPing(selectedColleague);
                      if (selectedColleague.floorId === userFloor) {
                        setActiveFloor(userFloor);
                        walkToPoint(selectedColleague.coords);
                      } else {
                        rideElevatorToFloor(selectedColleague.floorId, selectedColleague.coords);
                      }
                    }}
                    className="fp-btn fp-pill-cta flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    {pingSentTo === selectedColleague.id ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Ping Sent!
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        Wave &amp; Walk ({selectedColleague.floorId})
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openDirectChatWithColleague(selectedColleague)}
                  aria-label={`Open encrypted chat with ${selectedColleague.name}`}
                  className="fp-btn px-3 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 shrink-0"
                  style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
                >
                  <MessageSquare className="h-3.5 w-3.5 text-cyan-400" />
                  Chat
                </button>
              </div>

              {/* Desk Sticky Notes (Leave a note on this colleague's desk) */}
              <div
                className="pt-3 border-t space-y-2"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                    <StickyNote className="h-3.5 w-3.5" />
                    Desk Sticky Notes ({getActiveNotesForColleague(stickyNotes, selectedColleague.id).length})
                  </span>
                  <span style={{ color: 'var(--fp-text-muted)' }}>24h auto-expire</span>
                </div>

                {getActiveNotesForColleague(stickyNotes, selectedColleague.id).map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-lg border text-[11px] space-y-0.5"
                    style={{
                      background: isDark ? 'rgba(250, 204, 21, 0.08)' : '#fefce8',
                      borderColor: 'rgba(250, 204, 21, 0.35)',
                    }}
                  >
                    <div style={{ color: 'var(--fp-text)' }}>{n.text}</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--fp-text-muted)' }}>
                      — {n.authorName}
                    </div>
                  </div>
                ))}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const created = createDeskStickyNote(
                      selectedColleague.id,
                      session.userName,
                      noteDraft,
                    );
                    if (created) {
                      setStickyNotes((prev) => [created, ...prev]);
                      setNoteDraft('');
                      setCollectiveHelps((c) => c + 1);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={120}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={`Leave a sticky note on ${selectedColleague.name.split(' ')[0]}'s desk...`}
                    aria-label={`Leave a sticky note on ${selectedColleague.name}'s desk`}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-xs border outline-none"
                    style={{
                      background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                      borderColor: 'var(--fp-border)',
                      color: 'var(--fp-text)',
                    }}
                  />
                  <button
                    type="submit"
                    className="fp-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold border"
                    style={{ borderColor: 'rgba(250, 204, 21, 0.45)', color: '#fde047' }}
                  >
                    Stick
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* All-Floor Campus Directory */}
          <div className="fp-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider" style={{ color: 'var(--fp-text-muted)' }}>
                Campus Directory ({filteredColleagues.length})
              </span>
              <Navigation className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {filteredColleagues.map((col) => {
                const active = selectedColleague?.id === col.id;
                const meta = STATUS_META[col.status];
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => handleSelectColleague(col)}
                    className="fp-btn w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                        <span>{col.name}</span>
                        <span
                          className="font-mono text-[10px] px-1.5 py-0.2 rounded border"
                          style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
                        >
                          {col.floorId}
                        </span>
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--fp-text-muted)' }}>
                        {col.skills.slice(0, 3).join(' · ')}
                      </div>
                    </div>
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ background: meta.color }}
                      title={meta.label}
                    />
                  </button>
                );
              })}

              {filteredColleagues.length === 0 && (
                <div className="py-6 text-center text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  <MapPin className="h-4 w-4 mx-auto mb-1 opacity-60" />
                  No colleagues match &ldquo;{query}&rdquo;. Try IAM, Payroll, VP, or Sweets.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <QuickMapChatDrawer
        onRouteToPeer={(peerId) => {
          const target = INITIAL_COLLEAGUES.find((c) => c.id === peerId);
          if (target) {
            setSelectedId(target.id);
            setActiveFloor(target.floorId);
          }
        }}
      />
    </section>
  );
};
