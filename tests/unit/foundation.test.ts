import { describe, expect, it } from 'vitest';
import {
  createInitialGeofence,
  disconnectOutsideOffice,
  reconnectInsideOffice,
} from '../../src/services/amplifyClient';

describe('FloorPulse Privacy Geofence Invariants', () => {
  it('starts inside office geofence with ephemeral coordinates', () => {
    const state = createInitialGeofence();
    expect(state.inOfficeGeofence).toBe(true);
    expect(state.officeWifiConnected).toBe(true);
    expect(state.monitoringActive).toBe(true);
    expect(state.deskCoords).toEqual({ x: 6, y: 5 });
  });

  it('immediately stops monitoring and wipes desk coordinates upon leaving office', () => {
    const inside = createInitialGeofence();
    const outside = disconnectOutsideOffice(inside);
    expect(outside.inOfficeGeofence).toBe(false);
    expect(outside.officeWifiConnected).toBe(false);
    expect(outside.monitoringActive).toBe(false);
    expect(outside.deskCoords).toBeNull();
  });

  it('remains idempotent when disconnectOutsideOffice is triggered repeatedly', () => {
    const once = disconnectOutsideOffice(createInitialGeofence());
    const twice = disconnectOutsideOffice(once);
    expect(twice.monitoringActive).toBe(false);
    expect(twice.deskCoords).toBeNull();
  });

  it('restores opt-in presence only when explicitly reconnecting on office Wi-Fi', () => {
    const outside = disconnectOutsideOffice(createInitialGeofence());
    const reconnected = reconnectInsideOffice(outside, { x: 10, y: 8 });
    expect(reconnected.inOfficeGeofence).toBe(true);
    expect(reconnected.officeWifiConnected).toBe(true);
    expect(reconnected.monitoringActive).toBe(true);
    expect(reconnected.deskCoords).toEqual({ x: 10, y: 8 });
  });

  it('defaults to standard pod coordinates when reconnecting without custom coords', () => {
    const outside = disconnectOutsideOffice(createInitialGeofence());
    const reconnected = reconnectInsideOffice(outside);
    expect(reconnected.deskCoords).toEqual({ x: 6, y: 5 });
    expect(Date.parse(reconnected.lastCheckedIso)).not.toBeNaN();
  });
});
