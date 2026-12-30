import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  type FloorPulseSession,
  type GeofenceState,
  type PresenceStatus,
  type WorkspaceTab,
  disconnectOutsideOffice,
  reconnectInsideOffice,
} from '../services/amplifyClient';
import {
  DEFAULT_CAMPUS_PERIMETER,
  evaluateCampusGeofence,
  type GeoCoordinates,
} from '../engine/geofence';
import type { FloorId } from '../data/officeFloorplan';
import type {
  ActiveCommuteTrip,
  CarpoolRide,
  CommuteHistoryEntry,
  CultureBeaconItem,
  EmergencyContact,
} from '../engine/commuteAndBeacons';
import type {
  PromotionMilestone,
  SafetyReportReceipt,
  SafetyResolutionStatus,
  TeamQuest,
  WorkspacePersona,
} from '../engine/mindmapAndSafety';
import type {
  AppIntegration,
  ChatChannel,
  ChatMessage,
  JiraTicket,
} from '../engine/chatCrypto';
import {
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
  SYNC_CHANNEL_NAME,
  type PersistedFloorPulseState,
} from '../services/persistence';
import { getActiveCognitoUser, isCognitoConfigured } from '../services/cognitoAuth';
import {
  manualPunchOut,
  reconcileMidnightPunchOut,
  recordCampusEntry,
  recordCampusExit,
  type AttendanceShiftSession,
} from '../engine/attendanceSession';
import {
  findBlindTopicMatches,
  hashGoalTopic,
  type BlindTopicMatch,
  type CoLearnTopic,
} from '../engine/kpiMatcher';
import {
  fetchCloudWorkspace,
  isCloudApiConfigured,
  submitCloudSafetyReport,
  syncCloudPresence,
  wipeCloudCommute,
  wipeCloudPresence,
} from '../services/cloudApi';
import {
  gen3FetchActiveCampusPresence,
  gen3FetchLiveCampusMessages,
  gen3FetchMySafetyReports,
  gen3FindMutualColearners,
  gen3GetSession,
  gen3SendCampusMessage,
  gen3UpsertBlindKpiHash,
  gen3UpsertPresence,
  gen3WipePresenceWithReceipt,
  isAmplifyGen3Configured,
  type Gen3CampusMessageRow,
  type Gen3LivePresenceRow,
  type Gen3PeerMatch,
} from '../services/amplifyGen3Client';

interface FloorPulseContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activePersona: WorkspacePersona;
  setActivePersona: (persona: WorkspacePersona) => void;
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  session: FloorPulseSession & { email: string };
  userFloor: FloorId;
  setUserFloor: (floor: FloorId) => void;
  selfStatus: PresenceStatus;
  selfStatusNote: string;
  updateSelfPresence: (status: PresenceStatus, note: string) => void;
  signInProfile: (profile: { userName: string; email: string; roleTitle: string; floor: FloorId }) => void;
  signOutToSandbox: () => void;
  geofence: GeofenceState;
  lastDistanceMeters: number;
  leaveOfficeGeofence: () => void;
  enterOfficeGeofence: () => void;
  updateDeskCoords: (coords: { x: number; y: number }) => void;
  applyGpsCheck: (coords: GeoCoordinates, wifiConnected: boolean) => { inside: boolean; distanceMeters: number };
  beacons: CultureBeaconItem[];
  setBeacons: React.Dispatch<React.SetStateAction<CultureBeaconItem[]>>;
  carpools: CarpoolRide[];
  setCarpools: React.Dispatch<React.SetStateAction<CarpoolRide[]>>;
  activeTrip: ActiveCommuteTrip;
  setActiveTrip: React.Dispatch<React.SetStateAction<ActiveCommuteTrip>>;
  emergencyContact: EmergencyContact;
  setEmergencyContact: (contact: EmergencyContact) => void;
  tripHistory: CommuteHistoryEntry[];
  addTripHistoryEntry: (entry: CommuteHistoryEntry) => void;
  milestones: PromotionMilestone[];
  setMilestones: React.Dispatch<React.SetStateAction<PromotionMilestone[]>>;
  quests: TeamQuest[];
  setQuests: React.Dispatch<React.SetStateAction<TeamQuest[]>>;
  safetyReports: SafetyReportReceipt[];
  addSafetyReport: (report: SafetyReportReceipt) => void;
  updateSafetyReportStatus: (caseId: string, status: SafetyResolutionStatus) => void;
  channels: ChatChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ChatChannel[]>>;
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  jiraTickets: JiraTicket[];
  setJiraTickets: React.Dispatch<React.SetStateAction<JiraTicket[]>>;
  integrations: AppIntegration[];
  setIntegrations: React.Dispatch<React.SetStateAction<AppIntegration[]>>;
  isCloudLive: boolean;
  currentGen3UserId: string | null;
  liveCampusPeers: Gen3LivePresenceRow[];
  liveCampusMessages: Gen3CampusMessageRow[];
  sendLiveCampusMessage: (input: {
    channelType: 'PROXIMITY' | 'WHISPER' | 'DM' | 'STICKY_NOTE';
    floor?: number;
    recipientId?: string | null;
    recipientName?: string | null;
    body: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  liveMutualMatches: Gen3PeerMatch[];
  cloudSyncedAt: string | null;
  lastServerWipeReceipt: string | null;
  shiftSession: AttendanceShiftSession;
  punchOutShift: () => void;
  toggleAutoCheckIn: () => void;
  simulateMidnightAutoPunch: () => void;
  myCoLearnTopics: CoLearnTopic[];
  optedInCoLearnTopicIds: string[];
  blindKpiMatches: BlindTopicMatch[];
  toggleCoLearnOptIn: (topicId: string) => void;
  toggleMyCoLearnTopic: (topic: CoLearnTopic) => void;
  quickChatPeer: { colleagueId: string; sharedTopic: string } | null;
  openQuickChat: (colleagueId: string, sharedTopic: string) => void;
  closeQuickChat: () => void;
  activeChatChannelId: string;
  setActiveChatChannelId: (channelId: string) => void;
  openDirectChatWithColleague: (colleague: {
    id: string;
    name: string;
    role: string;
    floorId: string;
  }) => void;
  joinCoLearnStudyGroup: (topicId: string, topicLabel: string, memberCount: number) => void;
  resetDemoState: () => void;
}

const FloorPulseContext = createContext<FloorPulseContextValue | null>(null);

const VALID_TABS: WorkspaceTab[] = ['home', 'map', 'workhub', 'commute', 'mindmap', 'safety'];

function readInitialTab(): WorkspaceTab {
  if (typeof window === 'undefined') return 'home';
  const hashTab = window.location.hash.replace(/^#/, '') as WorkspaceTab;
  if (VALID_TABS.includes(hashTab)) return hashTab;
  try {
    const saved = window.sessionStorage.getItem('fp_active_tab') as WorkspaceTab | null;
    if (saved && VALID_TABS.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'home';
}

function readInitialChatChannel(fallbackId: string): string {
  if (typeof window === 'undefined') return fallbackId;
  try {
    return window.sessionStorage.getItem('fp_active_chat_id') || fallbackId;
  } catch {
    return fallbackId;
  }
}

export const FloorPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedFloorPulseState>(() => loadPersistedState());
  const [activeTab, setActiveTabState] = useState<WorkspaceTab>(() => readInitialTab());
  const [activeChatChannelId, setActiveChatChannelIdState] = useState<string>(() =>
    readInitialChatChannel(state.channels[0]?.id ?? 'ch-cloud-sec'),
  );

  const setActiveTab = (tab: WorkspaceTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('fp_active_tab', tab);
        window.history.replaceState(null, '', `#${tab}`);
      } catch {
        // Ignore storage/history errors
      }
    }
  };

  const setActiveChatChannelId = (channelId: string) => {
    setActiveChatChannelIdState(channelId);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('fp_active_chat_id', channelId);
      } catch {
        // Ignore storage errors
      }
    }
  };
  const [quickChatPeer, setQuickChatPeer] = useState<{
    colleagueId: string;
    sharedTopic: string;
  } | null>(null);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const [currentGen3UserId, setCurrentGen3UserId] = useState<string | null>(null);
  const [liveCampusPeers, setLiveCampusPeers] = useState<Gen3LivePresenceRow[]>([]);
  const [liveCampusMessages, setLiveCampusMessages] = useState<Gen3CampusMessageRow[]>([]);
  const [liveMutualMatches, setLiveMutualMatches] = useState<Gen3PeerMatch[]>([]);
  const [lastServerWipeReceipt, setLastServerWipeReceipt] = useState<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const suppressBroadcastRef = useRef(false);

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Hydrate active Amplify Gen 3 Better Auth session, live campus peers & saved safety reports
  useEffect(() => {
    let active = true;
    if (isAmplifyGen3Configured()) {
      const refreshLiveGen3 = async () => {
        if (typeof document !== 'undefined' && document.hidden) return;
        const gen3User = await gen3GetSession().catch(() => null);
        if (!active || !gen3User) return;
        setCurrentGen3UserId(gen3User.id);
        setState((prev) => ({
          ...prev,
          session: {
            ...prev.session,
            mode: 'AMPLIFY_AUTH',
            userName: gen3User.name || prev.session.userName,
            email: gen3User.email || prev.session.email,
          },
        }));
        const [peers, liveMsgs, matches, savedReports] = await Promise.all([
          gen3FetchActiveCampusPresence().catch(() => []),
          gen3FetchLiveCampusMessages(50).catch(() => []),
          gen3FindMutualColearners().catch(() => []),
          gen3FetchMySafetyReports().catch(() => []),
        ]);
        if (!active) return;
        setLiveCampusPeers(peers.filter((p) => p.owner_id !== gen3User.id));
        setLiveCampusMessages(liveMsgs);
        setLiveMutualMatches(matches);
        setCloudSyncedAt(new Date().toISOString());
        if (savedReports.length > 0) {
          setState((prev) => {
            const existingIds = new Set(prev.safetyReports.map((r) => r.caseId));
            const hydrated: SafetyReportReceipt[] = savedReports
              .filter((r) => !existingIds.has(r.case_id))
              .map((r) => ({
                caseId: r.case_id,
                category:
                  r.category === 'UNSAFE_COMMUTE'
                    ? 'UNSAFE_COMMUTE'
                    : r.category === 'BURNOUT_OVERWORK'
                      ? 'BURNOUT_OR_COERCION'
                      : r.category === 'HOSTILE_BEHAVIOR'
                        ? 'FACILITY_SAFETY'
                        : 'HARASSMENT_OR_DISRESPECT',
                reporterLabel: r.is_anonymous ? 'Anonymous (ID stripped)' : gen3User.name || 'Employee',
                anonymous: r.is_anonymous,
                ownerScopedOnly: true,
                summary: r.summary,
                submittedAtIso: r.created_at,
                resolutionStatus:
                  r.status === 'RESOLVED'
                    ? 'RESOLVED'
                    : r.status === 'UNDER_REVIEW'
                      ? 'INVESTIGATING'
                      : 'RECEIVED',
              }));
            if (hydrated.length === 0) return prev;
            return { ...prev, safetyReports: [...hydrated, ...prev.safetyReports] };
          });
        }
      };
      void refreshLiveGen3();
      // Fast 2.5-second multiplayer presence & chat polling when visible (paused on hidden tabs to stay $0/mo)
      const pollId = window.setInterval(() => {
        void refreshLiveGen3();
      }, 2500);
      return () => {
        active = false;
        window.clearInterval(pollId);
      };
    }
    if (!isCognitoConfigured()) return undefined;
    getActiveCognitoUser().then((cognitoUser) => {
      if (!active || !cognitoUser) return;
      setState((prev) => ({
        ...prev,
        session: {
          ...prev.session,
          mode: 'AMPLIFY_AUTH',
          userName: cognitoUser.fullName || prev.session.userName,
          email: cognitoUser.email || prev.session.email,
        },
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  // Poll live AWS API Gateway + DynamoDB workspace when live cloud API is configured
  useEffect(() => {
    if (!isCloudApiConfigured()) return undefined;
    let active = true;
    const syncOnce = async () => {
      const payload = await fetchCloudWorkspace();
      if (!active || !payload) return;
      setCloudSyncedAt(payload.syncedAt);
      if (payload.beacons.length > 0) {
        setState((prev) => {
          const existingIds = new Set(prev.beacons.map((b) => b.id));
          const mergedCloud: CultureBeaconItem[] = payload.beacons
            .filter((b) => !existingIds.has(b.id))
            .map((b) => ({
              id: b.id,
              kind:
                b.category === 'SWEETS_SHARE' || b.category === 'TREATS'
                  ? 'TREATS'
                  : b.category === 'OFFICE_EVENT' || b.category === 'EVENT'
                    ? 'EVENT'
                    : 'COFFEE',
              title: b.title,
              hostName: b.hostName,
              location: b.locationLabel,
              startsIn: 'Live on AWS',
              attendees: [b.hostName],
            }));
          if (mergedCloud.length === 0) return prev;
          return { ...prev, beacons: [...mergedCloud, ...prev.beacons] };
        });
      }
    };
    void syncOnce();
    const timer = window.setInterval(() => {
      void syncOnce();
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Real-time debounced (600ms) multiplayer position & floor broadcast to PostgreSQL 17
  useEffect(() => {
    if (
      !isAmplifyGen3Configured() ||
      state.session.mode !== 'AMPLIFY_AUTH' ||
      !state.geofence.inOfficeGeofence ||
      !state.geofence.deskCoords
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const floorNum = Number(state.userFloor.replace('F', '')) || 4;
      void gen3UpsertPresence({
        display_name: state.session.userName,
        role_title: state.session.roleTitle,
        floor: floorNum,
        desk_x: state.geofence.deskCoords?.x ?? 6,
        desk_y: state.geofence.deskCoords?.y ?? 5,
        aura: state.selfStatus === 'OFF_CAMPUS' ? 'INVISIBLE' : state.selfStatus,
        in_campus: true,
        custom_status: state.selfStatusNote.slice(0, 32),
      }).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    state.session.mode,
    state.session.userName,
    state.session.roleTitle,
    state.userFloor,
    state.geofence.inOfficeGeofence,
    state.geofence.deskCoords?.x,
    state.geofence.deskCoords?.y,
    state.selfStatus,
  ]);

  // Persist to localStorage & broadcast live to sibling browser tabs
  useEffect(() => {
    savePersistedState(state);
    if (!suppressBroadcastRef.current && channelRef.current) {
      channelRef.current.postMessage({ type: 'SYNC_STATE', payload: state });
    }
    suppressBroadcastRef.current = false;
  }, [state]);

  // Listen for live updates from other tabs via BroadcastChannel
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
      return undefined;
    }
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_STATE' && event.data.payload) {
        suppressBroadcastRef.current = true;
        setState(event.data.payload as PersistedFloorPulseState);
      }
    };
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const toggleTheme = () =>
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));

  const setActivePersona = (persona: WorkspacePersona) =>
    setState((prev) => ({ ...prev, activePersona: persona }));

  const setUserFloor = (floor: FloorId) =>
    setState((prev) => ({ ...prev, userFloor: floor }));

  const updateSelfPresence = (status: PresenceStatus, note: string) =>
    setState((prev) => {
      if (isAmplifyGen3Configured() && prev.session.mode === 'AMPLIFY_AUTH') {
        const floorNum = Number(prev.userFloor.replace('F', '')) || 4;
        void gen3UpsertPresence({
          display_name: prev.session.userName,
          role_title: prev.session.roleTitle,
          floor: floorNum,
          desk_x: prev.geofence.deskCoords?.x ?? null,
          desk_y: prev.geofence.deskCoords?.y ?? null,
          aura: status === 'OFF_CAMPUS' ? 'INVISIBLE' : status,
          in_campus: prev.geofence.inOfficeGeofence && status !== 'OFF_CAMPUS',
        }).catch(() => {});
      }
      return {
        ...prev,
        selfStatus: status,
        selfStatusNote: note.trim() || prev.selfStatusNote,
      };
    });

  const signInProfile = (profile: {
    userName: string;
    email: string;
    roleTitle: string;
    floor: FloorId;
  }) => {
    setState((prev) => ({
      ...prev,
      userFloor: profile.floor,
      session: {
        ...prev.session,
        mode: 'AMPLIFY_AUTH',
        userName: profile.userName.trim(),
        email: profile.email.trim().toLowerCase(),
        roleTitle: profile.roleTitle.trim() || 'Cloud Engineer',
      },
    }));
  };

  const signOutToSandbox = () => {
    const defaults = createDefaultPersistedState();
    setState((prev) => ({
      ...prev,
      session: defaults.session,
    }));
  };

  const leaveOfficeGeofence = () => {
    setState((prev) => ({
      ...prev,
      lastDistanceMeters: 420,
      geofence: disconnectOutsideOffice(prev.geofence),
      shiftSession: recordCampusExit(prev.shiftSession),
    }));
    if (isAmplifyGen3Configured()) {
      void gen3WipePresenceWithReceipt()
        .then((res) => {
          if (res.ok && res.receipt) {
            setLastServerWipeReceipt(
              `Postgres 17 RLS Wipe · ${res.receipt.receipt_id} (${res.receipt.receipt_sha256.slice(0, 10)})`,
            );
          }
        })
        .catch(() => {});
      return;
    }
    // Legacy API Gateway DeleteItem fallback when Gen 3 is not configured
    void wipeCloudPresence().then((res) => {
      if (res.ok && res.requestId) {
        setLastServerWipeReceipt(`AWS DynamoDB DeleteItem · Req ${res.requestId.slice(0, 8)}`);
      }
    });
  };

  const enterOfficeGeofence = () => {
    setLastServerWipeReceipt(null);
    setState((prev) => {
      const nextGeo = reconnectInsideOffice(prev.geofence);
      if (isAmplifyGen3Configured()) {
        const floorNum = Number(prev.userFloor.replace('F', '')) || 4;
        void gen3UpsertPresence({
          display_name: prev.session.userName,
          role_title: prev.session.roleTitle,
          floor: floorNum,
          desk_x: nextGeo.deskCoords?.x ?? 6,
          desk_y: nextGeo.deskCoords?.y ?? 5,
          aura: prev.selfStatus === 'OFF_CAMPUS' ? 'OPEN' : prev.selfStatus,
          in_campus: true,
        }).catch(() => {});
      } else {
        void syncCloudPresence({
          userName: prev.session.userName,
          floor: prev.userFloor,
          status: prev.selfStatus,
          deskCoords: nextGeo.deskCoords,
        });
      }
      return {
        ...prev,
        lastDistanceMeters: 12,
        geofence: nextGeo,
        shiftSession: recordCampusEntry(prev.shiftSession),
      };
    });
  };

  const updateDeskCoords = (coords: { x: number; y: number }) => {
    setState((prev) => {
      if (!prev.geofence.monitoringActive || !prev.geofence.inOfficeGeofence) {
        return prev;
      }
      return {
        ...prev,
        geofence: {
          ...prev.geofence,
          deskCoords: coords,
          lastCheckedIso: new Date().toISOString(),
        },
      };
    });
  };

  const applyGpsCheck = (coords: GeoCoordinates, wifiConnected: boolean) => {
    const result = evaluateCampusGeofence(
      state.geofence,
      coords,
      wifiConnected,
      DEFAULT_CAMPUS_PERIMETER,
    );
    setState((prev) => ({
      ...prev,
      lastDistanceMeters: result.distanceMeters,
      geofence: result.nextState,
      shiftSession: result.insidePerimeter
        ? recordCampusEntry(prev.shiftSession)
        : recordCampusExit(prev.shiftSession),
    }));
    return { inside: result.insidePerimeter, distanceMeters: result.distanceMeters };
  };

  const punchOutShift = () =>
    setState((prev) => ({ ...prev, shiftSession: manualPunchOut(prev.shiftSession) }));

  const toggleAutoCheckIn = () =>
    setState((prev) => ({
      ...prev,
      shiftSession: {
        ...prev.shiftSession,
        autoCheckInEnabled: !prev.shiftSession.autoCheckInEnabled,
      },
    }));

  const simulateMidnightAutoPunch = () =>
    setState((prev) => ({
      ...prev,
      shiftSession: reconcileMidnightPunchOut(prev.shiftSession, new Date(), true),
    }));

  const blindKpiMatches = findBlindTopicMatches(
    state.myCoLearnTopics,
    state.optedInCoLearnTopicIds,
  );

  const toggleCoLearnOptIn = (topicId: string) => {
    const topic = state.myCoLearnTopics.find((t) => t.id === topicId);
    const nextOptedIn = !state.optedInCoLearnTopicIds.includes(topicId);
    setState((prev) => {
      const exists = prev.optedInCoLearnTopicIds.includes(topicId);
      return {
        ...prev,
        optedInCoLearnTopicIds: exists
          ? prev.optedInCoLearnTopicIds.filter((id) => id !== topicId)
          : [...prev.optedInCoLearnTopicIds, topicId],
      };
    });
    // Real Web Crypto PBKDF2-HMAC-SHA256 digest -> PostgreSQL 17 blind_kpi_hashes + mutual RPC
    if (topic && isAmplifyGen3Configured()) {
      void hashGoalTopic(topic.canonicalKey || topic.label)
        .then((digest) => gen3UpsertBlindKpiHash(digest, topic.label, nextOptedIn))
        .then(() => gen3FindMutualColearners())
        .then((matches) => setLiveMutualMatches(matches))
        .catch(() => {});
    }
  };

  const toggleMyCoLearnTopic = (topic: CoLearnTopic) =>
    setState((prev) => {
      const exists = prev.myCoLearnTopics.some((t) => t.id === topic.id);
      return {
        ...prev,
        myCoLearnTopics: exists
          ? prev.myCoLearnTopics.filter((t) => t.id !== topic.id)
          : [...prev.myCoLearnTopics, topic],
        optedInCoLearnTopicIds: exists
          ? prev.optedInCoLearnTopicIds.filter((id) => id !== topic.id)
          : prev.optedInCoLearnTopicIds,
      };
    });

  const openQuickChat = (colleagueId: string, sharedTopic: string) =>
    setQuickChatPeer({ colleagueId, sharedTopic });

  const closeQuickChat = () => setQuickChatPeer(null);

  const sendLiveCampusMessage = async (input: {
    channelType: 'PROXIMITY' | 'WHISPER' | 'DM' | 'STICKY_NOTE';
    floor?: number;
    recipientId?: string | null;
    recipientName?: string | null;
    body: string;
  }) => {
    const floorNum = input.floor ?? (Number(state.userFloor.replace('F', '')) || 4);
    const res = await gen3SendCampusMessage({
      channelType: input.channelType,
      floor: floorNum,
      senderName: state.session.userName,
      recipientId: input.recipientId ?? null,
      recipientName: input.recipientName ?? null,
      body: input.body,
    });
    if (res.ok) {
      const updated = await gen3FetchLiveCampusMessages(50).catch(() => null);
      if (updated) setLiveCampusMessages(updated);
    }
    return res;
  };

  const openDirectChatWithColleague = (colleague: {
    id: string;
    name: string;
    role: string;
    floorId: string;
  }) => {
    if (colleague.id.startsWith('live-')) {
      openQuickChat(colleague.id, 'Live Campus Chat');
      return;
    }
    const existing = state.channels.find(
      (c) => c.kind === 'DM' && c.name.toLowerCase() === colleague.name.toLowerCase(),
    );
    const targetId = existing ? existing.id : `dm-${colleague.id}`;
    if (!existing) {
      setState((prev) => ({
        ...prev,
        channels: [
          ...prev.channels,
          {
            id: targetId,
            kind: 'DM',
            name: colleague.name,
            topic: `${colleague.role} · ${colleague.floorId}`,
            membersCount: 2,
            unread: 0,
            bridgeTarget: 'NONE',
          },
        ],
      }));
    } else {
      setState((prev) => ({
        ...prev,
        channels: prev.channels.map((c) => (c.id === targetId ? { ...c, unread: 0 } : c)),
      }));
    }
    setActiveChatChannelId(targetId);
    setActiveTab('workhub');
  };

  const joinCoLearnStudyGroup = (topicId: string, topicLabel: string, memberCount: number) => {
    const channelId = `grp-${topicId}`;
    const slug = topicLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 22);
    const existing = state.channels.find((c) => c.id === channelId);
    if (!existing) {
      setState((prev) => ({
        ...prev,
        channels: [
          {
            id: channelId,
            kind: 'GROUP',
            name: `#colearn-${slug}`,
            topic: `Opt-in Blind KPI Study Pod · ${topicLabel}`,
            membersCount: memberCount + 1,
            unread: 0,
            bridgeTarget: 'NONE',
          },
          ...prev.channels,
        ],
        messages: [
          ...prev.messages,
          {
            id: `msg-join-${Date.now()}`,
            channelId,
            senderName: 'Priya Nair',
            senderInitials: 'PN',
            plaintext: `Welcome to the ${topicLabel} study pod! We meet at Floor 4 Coffee Lounge at 4 PM — jump in anytime.`,
            ciphertextPreview: 'c4a81f90e2b73d51a6c8e0f491b2d7a3',
            ivHex: '7f2e9c41a0b85d36e1c4a902',
            bridgedTo: null,
            sentAtIso: new Date().toISOString(),
          },
        ],
      }));
    }
    setQuickChatPeer(null);
    setActiveChatChannelId(channelId);
    setActiveTab('workhub');
  };

  const setBeacons: React.Dispatch<React.SetStateAction<CultureBeaconItem[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      beacons: typeof updater === 'function' ? updater(prev.beacons) : updater,
    }));

  const setCarpools: React.Dispatch<React.SetStateAction<CarpoolRide[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      carpools: typeof updater === 'function' ? updater(prev.carpools) : updater,
    }));

  const setActiveTrip: React.Dispatch<React.SetStateAction<ActiveCommuteTrip>> = (updater) =>
    setState((prev) => ({
      ...prev,
      activeTrip: typeof updater === 'function' ? updater(prev.activeTrip) : updater,
    }));

  const setEmergencyContact = (contact: EmergencyContact) =>
    setState((prev) => ({ ...prev, emergencyContact: contact }));

  const addTripHistoryEntry = (entry: CommuteHistoryEntry) => {
    setState((prev) => ({ ...prev, tripHistory: [entry, ...prev.tripHistory] }));
    // Real server-side DynamoDB DeleteItem when employee checks in home safely
    void wipeCloudCommute();
  };

  const setMilestones: React.Dispatch<React.SetStateAction<PromotionMilestone[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      milestones: typeof updater === 'function' ? updater(prev.milestones) : updater,
    }));

  const setQuests: React.Dispatch<React.SetStateAction<TeamQuest[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      quests: typeof updater === 'function' ? updater(prev.quests) : updater,
    }));

  const addSafetyReport = (report: SafetyReportReceipt) => {
    setState((prev) => ({
      ...prev,
      safetyReports: [report, ...prev.safetyReports],
    }));
    // Persist owner-scoped SafetyReport to DynamoDB when signed in via Cognito JWT
    void submitCloudSafetyReport({
      category: report.category,
      severity: 'HIGH',
      anonymous: report.anonymous,
      summary: report.summary,
    });
  };

  const updateSafetyReportStatus = (caseId: string, status: SafetyResolutionStatus) =>
    setState((prev) => ({
      ...prev,
      safetyReports: prev.safetyReports.map((r) =>
        r.caseId === caseId ? { ...r, resolutionStatus: status } : r,
      ),
    }));

  const setChannels: React.Dispatch<React.SetStateAction<ChatChannel[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      channels: typeof updater === 'function' ? updater(prev.channels) : updater,
    }));

  const setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      messages: typeof updater === 'function' ? updater(prev.messages) : updater,
    }));

  const setJiraTickets: React.Dispatch<React.SetStateAction<JiraTicket[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      jiraTickets: typeof updater === 'function' ? updater(prev.jiraTickets) : updater,
    }));

  const setIntegrations: React.Dispatch<React.SetStateAction<AppIntegration[]>> = (updater) =>
    setState((prev) => ({
      ...prev,
      integrations: typeof updater === 'function' ? updater(prev.integrations) : updater,
    }));

  const resetDemoState = () => setState(createDefaultPersistedState());

  return (
    <FloorPulseContext.Provider
      value={{
        theme: state.theme,
        toggleTheme,
        activePersona: state.activePersona,
        setActivePersona,
        activeTab,
        setActiveTab,
        session: state.session,
        userFloor: state.userFloor,
        setUserFloor,
        selfStatus: state.selfStatus,
        selfStatusNote: state.selfStatusNote,
        updateSelfPresence,
        signInProfile,
        signOutToSandbox,
        geofence: state.geofence,
        lastDistanceMeters: state.lastDistanceMeters,
        leaveOfficeGeofence,
        enterOfficeGeofence,
        updateDeskCoords,
        applyGpsCheck,
        beacons: state.beacons,
        setBeacons,
        carpools: state.carpools,
        setCarpools,
        activeTrip: state.activeTrip,
        setActiveTrip,
        emergencyContact: state.emergencyContact,
        setEmergencyContact,
        tripHistory: state.tripHistory,
        addTripHistoryEntry,
        milestones: state.milestones,
        setMilestones,
        quests: state.quests,
        setQuests,
        safetyReports: state.safetyReports,
        addSafetyReport,
        updateSafetyReportStatus,
        channels: state.channels,
        setChannels,
        messages: state.messages,
        setMessages,
        jiraTickets: state.jiraTickets,
        setJiraTickets,
        integrations: state.integrations,
        setIntegrations,
        isCloudLive: isAmplifyGen3Configured() || isCloudApiConfigured(),
        currentGen3UserId,
        liveCampusPeers,
        liveCampusMessages,
        sendLiveCampusMessage,
        liveMutualMatches,
        cloudSyncedAt,
        lastServerWipeReceipt,
        shiftSession: state.shiftSession,
        punchOutShift,
        toggleAutoCheckIn,
        simulateMidnightAutoPunch,
        myCoLearnTopics: state.myCoLearnTopics,
        optedInCoLearnTopicIds: state.optedInCoLearnTopicIds,
        blindKpiMatches,
        toggleCoLearnOptIn,
        toggleMyCoLearnTopic,
        quickChatPeer,
        openQuickChat,
        closeQuickChat,
        activeChatChannelId,
        setActiveChatChannelId,
        openDirectChatWithColleague,
        joinCoLearnStudyGroup,
        resetDemoState,
      }}
    >
      {children}
    </FloorPulseContext.Provider>
  );
};

export function useFloorPulse(): FloorPulseContextValue {
  const ctx = useContext(FloorPulseContext);
  if (!ctx) throw new Error('useFloorPulse must be used within FloorPulseProvider');
  return ctx;
}
