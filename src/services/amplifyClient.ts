export type WorkspaceTab = 'home' | 'map' | 'workhub' | 'commute' | 'mindmap' | 'safety';

export type PresenceStatus =
  | 'OPEN'
  | 'DEEP_FOCUS'
  | 'QUIET_RECHARGE'
  | 'COFFEE'
  | 'TREATS'
  | 'CARPOOL'
  | 'INVISIBLE'
  | 'LOGGED_OUT'
  | 'OFF_CAMPUS';

export interface GeofenceState {
  inOfficeGeofence: boolean;
  officeWifiConnected: boolean;
  monitoringActive: boolean;
  deskCoords: { x: number; y: number } | null;
  lastCheckedIso: string;
}

export interface FloorPulseSession {
  mode: 'SANDBOX' | 'AMPLIFY_AUTH';
  userName: string;
  roleTitle: string;
  officeName: string;
}

export function createInitialGeofence(): GeofenceState {
  return {
    inOfficeGeofence: true,
    officeWifiConnected: true,
    monitoringActive: true,
    deskCoords: { x: 6, y: 5 },
    lastCheckedIso: new Date().toISOString(),
  };
}

/**
 * Hard Privacy Invariant:
 * Leaving the office geofence or disconnecting from office Wi-Fi
 * immediately stops monitoring and wipes ephemeral desk coordinates.
 */
export function disconnectOutsideOffice(state: GeofenceState): GeofenceState {
  return {
    ...state,
    inOfficeGeofence: false,
    officeWifiConnected: false,
    monitoringActive: false,
    deskCoords: null,
    lastCheckedIso: new Date().toISOString(),
  };
}

export function reconnectInsideOffice(
  state: GeofenceState,
  deskCoords: { x: number; y: number } = { x: 6, y: 5 },
): GeofenceState {
  return {
    ...state,
    inOfficeGeofence: true,
    officeWifiConnected: true,
    monitoringActive: true,
    deskCoords,
    lastCheckedIso: new Date().toISOString(),
  };
}
