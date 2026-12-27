import { describe, expect, it } from 'vitest';
import {
  createDefaultPersistedState,
  isValidCorporateEmail,
  parsePersistedState,
  sanitizeStateForLocalStorage,
} from '../../src/services/persistence';
import { isCognitoConfigured, validateCognitoPassword } from '../../src/services/cognitoAuth';
import { isCloudApiConfigured, runLiveUnauthorizedSafetyDrill } from '../../src/services/cloudApi';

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

  it('reports Cloud API config safely and returns HTTP 401 on unauthorized safety drill', async () => {
    expect(typeof isCloudApiConfigured()).toBe('boolean');
    const drill = await runLiveUnauthorizedSafetyDrill();
    expect(drill.httpStatus).toBe(401);
  });

  it('NEVER persists chat plaintext, safetyReports, or live commute share URLs to localStorage', () => {
    const state = createDefaultPersistedState();
    state.safetyReports = [
      {
        caseId: 'FP-SAFE-9999',
        category: 'HARASSMENT_OR_DISRESPECT',
        anonymous: true,
        reporterLabel: 'Anonymous Employee',
        summary: 'Confidential incident details',
        submittedAtIso: new Date().toISOString(),
        ownerScopedOnly: true,
        resolutionStatus: 'RECEIVED',
      },
    ];
    state.activeTrip.liveShareUrl = 'https://m.uber.com/ul/secret-trip-token';
    state.messages[0].plaintext = 'Top secret DM message';

    const sanitized = sanitizeStateForLocalStorage(state);
    expect(sanitized.safetyReports).toEqual([]);
    expect(sanitized.activeTrip.liveShareUrl).toBe('');
    expect(sanitized.messages).toEqual([]);

    // Reloading sanitized storage restores readable default messages without leaking plaintext
    const reloaded = parsePersistedState(JSON.stringify(sanitized));
    expect(reloaded.messages.length).toBeGreaterThan(0);
    expect(reloaded.messages[0].plaintext).not.toContain('[Encrypted payload');
  });
});
