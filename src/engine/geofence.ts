import {
  disconnectOutsideOffice,
  reconnectInsideOffice,
  type GeofenceState,
} from '../services/amplifyClient';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface CampusPerimeter {
  name: string;
  center: GeoCoordinates;
  radiusMeters: number;
}

export interface GeofenceEvaluation {
  insidePerimeter: boolean;
  distanceMeters: number;
  nextState: GeofenceState;
}

/**
 * Default campus perimeter (Bengaluru Outer Ring Road Tech Park).
 */
export const DEFAULT_CAMPUS_PERIMETER: CampusPerimeter = {
  name: 'Bengaluru Tech Park · Floor 4',
  center: { lat: 12.9352, lng: 77.6901 },
  radiusMeters: 180,
};

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function haversineMeters(a: GeoCoordinates, b: GeoCoordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Hard Privacy Invariant:
 * If the user's device is outside the campus perimeter OR office Wi-Fi is disconnected,
 * monitoring is immediately stopped and ephemeral desk coordinates are wiped to null.
 */
export function evaluateCampusGeofence(
  currentState: GeofenceState,
  deviceCoords: GeoCoordinates,
  officeWifiConnected: boolean,
  perimeter: CampusPerimeter = DEFAULT_CAMPUS_PERIMETER,
): GeofenceEvaluation {
  const distanceMeters = haversineMeters(deviceCoords, perimeter.center);
  const insidePerimeter = distanceMeters <= perimeter.radiusMeters && officeWifiConnected;

  if (!insidePerimeter) {
    return {
      insidePerimeter: false,
      distanceMeters,
      nextState: disconnectOutsideOffice(currentState),
    };
  }

  return {
    insidePerimeter: true,
    distanceMeters,
    nextState: reconnectInsideOffice(currentState, currentState.deskCoords ?? { x: 6, y: 5 }),
  };
}
