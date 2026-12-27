import {
  createInitialGeofence,
  type FloorPulseSession,
  type GeofenceState,
  type PresenceStatus,
} from './amplifyClient';
import {
  DEFAULT_EMERGENCY_CONTACT,
  INITIAL_BEACONS,
  INITIAL_CARPOOLS,
  INITIAL_COMPANY_CAB,
  type ActiveCommuteTrip,
  type CarpoolRide,
  type CommuteHistoryEntry,
  type CultureBeaconItem,
  type EmergencyContact,
} from '../engine/commuteAndBeacons';
import {
  INITIAL_MILESTONES,
  INITIAL_QUESTS,
  type PromotionMilestone,
  type SafetyReportReceipt,
  type TeamQuest,
  type WorkspacePersona,
} from '../engine/mindmapAndSafety';
import {
  INITIAL_CHANNELS,
  INITIAL_INTEGRATIONS,
  INITIAL_JIRA_TICKETS,
  INITIAL_MESSAGES,
  type AppIntegration,
  type ChatChannel,
  type ChatMessage,
  type JiraTicket,
} from '../engine/chatCrypto';
import { DEFAULT_CAMPUS_PERIMETER } from '../engine/geofence';
import {
  createInitialShiftSession,
  reconcileMidnightPunchOut,
  type AttendanceShiftSession,
} from '../engine/attendanceSession';
import { PRESET_COLEARN_TOPICS, type CoLearnTopic } from '../engine/kpiMatcher';
import type { FloorId } from '../data/officeFloorplan';

export const STORAGE_KEY = 'floorpulse_persisted_state_v1';
export const SYNC_CHANNEL_NAME = 'floorpulse-live-sync';

export interface PersistedFloorPulseState {
  version: 1;
  theme: 'light' | 'dark';
  activePersona: WorkspacePersona;
  session: FloorPulseSession & { email: string };
  userFloor: FloorId;
  selfStatus: PresenceStatus;
  selfStatusNote: string;
  geofence: GeofenceState;
  lastDistanceMeters: number;
  beacons: CultureBeaconItem[];
  carpools: CarpoolRide[];
  activeTrip: ActiveCommuteTrip;
  emergencyContact: EmergencyContact;
  tripHistory: CommuteHistoryEntry[];
  milestones: PromotionMilestone[];
  quests: TeamQuest[];
  safetyReports: SafetyReportReceipt[];
  channels: ChatChannel[];
  messages: ChatMessage[];
  jiraTickets: JiraTicket[];
  integrations: AppIntegration[];
  shiftSession: AttendanceShiftSession;
  myCoLearnTopics: CoLearnTopic[];
  optedInCoLearnTopicIds: string[];
}

export function isValidCorporateEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function createDefaultPersistedState(): PersistedFloorPulseState {
  return {
    version: 1,
    theme: 'dark',
    activePersona: 'EMPLOYEE',
    session: {
      mode: 'SANDBOX',
      userName: 'Abhishek Gupta',
      email: 'abhishek@floorpulse.demo',
      roleTitle: 'Senior DevSecOps Engineer',
      officeName: DEFAULT_CAMPUS_PERIMETER.name,
    },
    userFloor: 'F4',
    selfStatus: 'OPEN',
    selfStatusNote: 'Building zero-trust AWS Amplify architecture on Floor 4',
    geofence: createInitialGeofence(),
    lastDistanceMeters: 12,
    beacons: INITIAL_BEACONS,
    carpools: INITIAL_CARPOOLS,
    activeTrip: INITIAL_COMPANY_CAB,
    emergencyContact: DEFAULT_EMERGENCY_CONTACT,
    tripHistory: [],
    milestones: INITIAL_MILESTONES,
    quests: INITIAL_QUESTS,
    safetyReports: [],
    channels: INITIAL_CHANNELS,
    messages: INITIAL_MESSAGES,
    jiraTickets: INITIAL_JIRA_TICKETS,
    integrations: INITIAL_INTEGRATIONS,
    shiftSession: createInitialShiftSession(),
    myCoLearnTopics: [PRESET_COLEARN_TOPICS[0], PRESET_COLEARN_TOPICS[1]],
    optedInCoLearnTopicIds: [],
  };
}

/**
 * Hydrates persisted state safely with schema fallback and hard privacy enforcement:
 * if monitoringActive is false, deskCoords is ALWAYS forced to null.
 */
export function parsePersistedState(raw: string | null): PersistedFloorPulseState {
  const defaults = createDefaultPersistedState();
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedFloorPulseState>;
    if (!parsed || parsed.version !== 1) return defaults;

    const mergedGeofence: GeofenceState = parsed.geofence
      ? {
          ...defaults.geofence,
          ...parsed.geofence,
          deskCoords: parsed.geofence.monitoringActive ? parsed.geofence.deskCoords ?? { x: 6, y: 5 } : null,
        }
      : defaults.geofence;

    return {
      ...defaults,
      ...parsed,
      session: { ...defaults.session, ...(parsed.session ?? {}) },
      geofence: mergedGeofence,
      beacons: Array.isArray(parsed.beacons) ? parsed.beacons : defaults.beacons,
      carpools: Array.isArray(parsed.carpools) ? parsed.carpools : defaults.carpools,
      activeTrip: { ...defaults.activeTrip, ...(parsed.activeTrip ?? {}) },
      emergencyContact: { ...defaults.emergencyContact, ...(parsed.emergencyContact ?? {}) },
      tripHistory: Array.isArray(parsed.tripHistory) ? parsed.tripHistory : [],
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones : defaults.milestones,
      quests: Array.isArray(parsed.quests) ? parsed.quests : defaults.quests,
      safetyReports: Array.isArray(parsed.safetyReports) ? parsed.safetyReports : [],
      channels: Array.isArray(parsed.channels) ? parsed.channels : defaults.channels,
      messages:
        Array.isArray(parsed.messages) &&
        parsed.messages.length > 0 &&
        !parsed.messages.every((m) => m.plaintext.startsWith('[Encrypted payload'))
          ? parsed.messages
          : defaults.messages,
      jiraTickets: Array.isArray(parsed.jiraTickets) ? parsed.jiraTickets : defaults.jiraTickets,
      integrations: Array.isArray(parsed.integrations) ? parsed.integrations : defaults.integrations,
      shiftSession: parsed.shiftSession
        ? reconcileMidnightPunchOut({ ...defaults.shiftSession, ...parsed.shiftSession })
        : defaults.shiftSession,
      myCoLearnTopics: Array.isArray(parsed.myCoLearnTopics)
        ? parsed.myCoLearnTopics
        : defaults.myCoLearnTopics,
      optedInCoLearnTopicIds: Array.isArray(parsed.optedInCoLearnTopicIds)
        ? parsed.optedInCoLearnTopicIds
        : [],
    };
  } catch {
    return defaults;
  }
}

export function loadPersistedState(): PersistedFloorPulseState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultPersistedState();
  }
  return parsePersistedState(window.localStorage.getItem(STORAGE_KEY));
}

/**
 * Hard client-side privacy sanitizer before writing to browser localStorage:
 * - NEVER persists sensitive Safety Reports in localStorage (kept in-memory / Cognito-scoped cloud only).
 * - NEVER persists chat plaintext in localStorage (retains ciphertext/IV metadata only).
 * - NEVER persists live commute ride-share URLs in localStorage.
 * - Forces deskCoords = null whenever geofence monitoring is inactive.
 */
export function sanitizeStateForLocalStorage(
  state: PersistedFloorPulseState,
): PersistedFloorPulseState {
  return {
    ...state,
    geofence: {
      ...state.geofence,
      deskCoords: state.geofence.monitoringActive ? state.geofence.deskCoords : null,
    },
    activeTrip: {
      ...state.activeTrip,
      liveShareUrl: '',
    },
    safetyReports: [],
    messages: [],
  };
}

export function savePersistedState(state: PersistedFloorPulseState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sanitized = sanitizeStateForLocalStorage(state);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
