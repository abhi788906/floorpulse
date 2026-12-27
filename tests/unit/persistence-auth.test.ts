import { describe, expect, it } from 'vitest';
import {
  createDefaultPersistedState,
  isValidCorporateEmail,
  parsePersistedState,
} from '../../src/services/persistence';
import { isCognitoConfigured, validateCognitoPassword } from '../../src/services/cognitoAuth';

describe('FloorPulse Persistence, Hydration & Privacy Invariants', () => {
  it('hydrates persisted state cleanly and preserves user mutations across reloads', () => {
    const base = createDefaultPersistedState();
    base.userFloor = 'F5';
    base.session.userName = 'Priya Nair';
    const serialized = JSON.stringify(base);
    const hydrated = parsePersistedState(serialized);

    expect(hydrated.userFloor).toBe('F5');
    expect(hydrated.session.userName).toBe('Priya Nair');
    expect(hydrated.beacons.length).toBe(base.beacons.length);
  });

  it('falls back gracefully to defaults on corrupted or invalid storage payloads', () => {
    const corrupted = parsePersistedState('{not-valid-json');
    expect(corrupted.version).toBe(1);
    expect(corrupted.userFloor).toBe('F4');

    const wrongVersion = parsePersistedState(JSON.stringify({ version: 99 }));
    expect(wrongVersion.version).toBe(1);
  });

  it('enforces hard privacy invariant on reload: off-campus monitoringActive=false always forces deskCoords=null', () => {
    const tampered = createDefaultPersistedState();
    tampered.geofence.monitoringActive = false;
    tampered.geofence.deskCoords = { x: 6, y: 5 }; // Tampered stale coords in storage

    const hydrated = parsePersistedState(JSON.stringify(tampered));
    expect(hydrated.geofence.monitoringActive).toBe(false);
    expect(hydrated.geofence.deskCoords).toBeNull();
  });

  it('validates corporate email addresses strictly', () => {
    expect(isValidCorporateEmail('abhishek@secada.in')).toBe(true);
    expect(isValidCorporateEmail('not-an-email')).toBe(false);
    expect(isValidCorporateEmail('user@localhost')).toBe(false);
  });

  it('enforces Cognito strong password policy (8+ chars, upper, lower, digit, symbol)', () => {
    expect(validateCognitoPassword('short1!')).not.toBeNull();
    expect(validateCognitoPassword('alllower1!')).not.toBeNull();
    expect(validateCognitoPassword('ALLUPPER1!')).not.toBeNull();
    expect(validateCognitoPassword('NoDigits!!')).not.toBeNull();
    expect(validateCognitoPassword('NoSymbol12')).not.toBeNull();
    expect(validateCognitoPassword('FloorPulse#2026')).toBeNull();
  });

  it('reports Cognito config status safely without crashing when env vars are absent', () => {
    expect(typeof isCognitoConfigured()).toBe('boolean');
  });
});
