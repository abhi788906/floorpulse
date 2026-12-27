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
  fetchCloudWorkspace,
  isCloudApiConfigured,
  submitCloudSafetyReport,
  syncCloudPresence,
  wipeCloudCommute,
  wipeCloudPresence,
} from '../services/cloudApi';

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
  cloudSyncedAt: string | null;
  lastServerWipeReceipt: string | null;
  resetDemoState: () => void;
}

const FloorPulseContext = createContext<FloorPulseContextValue | null>(null);

export const FloorPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedFloorPulseState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const [lastServerWipeReceipt, setLastServerWipeReceipt] = useState<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const suppressBroadcastRef = useRef(false);

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Hydrate active Amazon Cognito session on mount when live Cognito pool is configured
  useEffect(() => {
    if (!isCognitoConfigured()) return undefined;
    let active = true;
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
    setState((prev) => ({
      ...prev,
      selfStatus: status,
      selfStatusNote: note.trim() || prev.selfStatusNote,
    }));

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
    }));
    // Real server-side DynamoDB DeleteItem when signed in with Cognito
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
      void syncCloudPresence({
        userName: prev.session.userName,
        floor: prev.userFloor,
        status: prev.selfStatus,
        deskCoords: nextGeo.deskCoords,
      });
      return {
        ...prev,
        lastDistanceMeters: 12,
        geofence: nextGeo,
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
    }));
    return { inside: result.insidePerimeter, distanceMeters: result.distanceMeters };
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
        isCloudLive: isCloudApiConfigured(),
        cloudSyncedAt,
        lastServerWipeReceipt,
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
