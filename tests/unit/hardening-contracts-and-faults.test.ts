import { describe, expect, it } from 'vitest';
import baseSql from '../../migrations/20261228103500_floorpulse_privacy_rls.sql?raw';
import hardeningSql from '../../migrations/20261229120000_hardening_audit_and_ttl.sql?raw';
import p0Sql from '../../migrations/20261230033000_fix_pod_rls_and_safety_privacy.sql?raw';
import multiplayerSql from '../../migrations/20261230041500_multiplayer_live_logout_grace.sql?raw';
import liveChatSql from '../../migrations/20261230121500_live_campus_chat_and_bubbles.sql?raw';
import indexHtml from '../../index.html?raw';
import authModalSrc from '../../src/components/AuthAccountModal.tsx?raw';
import quickChatSrc from '../../src/components/QuickMapChatDrawer.tsx?raw';
import storeSrc from '../../src/state/FloorPulseStore.tsx?raw';
import commuteDrawerSrc from '../../src/components/SafeCommuteDrawer.tsx?raw';
import safetyModalSrc from '../../src/components/SafetyShieldModal.tsx?raw';
import homeLandingSrc from '../../src/components/HomeLandingPage.tsx?raw';
import liveArchSrc from '../../src/components/LiveAmplifyArchitecture.tsx?raw';
import keepaliveYml from '../../.github/workflows/amplify-keepalive.yml?raw';
import {
  BLIND_DIGEST_VERSION,
  getCurrentEpochSalt,
  hashGoalTopic,
} from '../../src/engine/kpiMatcher';
import {
  clearRouteCache,
  findShortestPath,
  getRouteCacheSize,
} from '../../src/engine/pathfinding';
import { buildOfficeGrid } from '../../src/data/officeFloorplan';
import {
  createInitialGeofence,
  disconnectOutsideOffice,
} from '../../src/services/amplifyClient';
import { sanitizeStateForLocalStorage } from '../../src/services/persistence';

describe('Wave 1–3 Hardening: PBKDF2 Blind Digests, Route Cache, Fault Injection & SQL Contracts', () => {
  it('derives versioned PBKDF2-SHA256 digests that rotate across quarterly epoch salts', async () => {
    expect(BLIND_DIGEST_VERSION).toBe(2);
    const q4Salt = getCurrentEpochSalt(new Date('2026-12-29T00:00:00Z'));
    const q1Salt = getCurrentEpochSalt(new Date('2027-01-15T00:00:00Z'));
    expect(q4Salt).toBe('floorpulse:v2:2026-Q4');
    expect(q1Salt).toBe('floorpulse:v2:2027-Q1');

    const digestA = await hashGoalTopic('AWS Solutions Architect Certification', q4Salt);
    const digestB = await hashGoalTopic('  aws solutions architect certification ', q4Salt);
    const digestNextQuarter = await hashGoalTopic('AWS Solutions Architect Certification', q1Salt);

    expect(digestA).toMatch(/^[a-f0-9]{64}$/);
    expect(digestA).toBe(digestB);
    expect(digestA).not.toBe(digestNextQuarter);
  });

  it('caches A* shortest paths in the LRU cache and produces deterministic floor snapshots', () => {
    clearRouteCache();
    const f4 = buildOfficeGrid();
    const first = findShortestPath(f4, { x: 6, y: 5 }, { x: 16, y: 3 });
    expect(first.steps).toBeGreaterThan(0);
    expect(getRouteCacheSize()).toBe(1);

    const second = findShortestPath(f4, { x: 6, y: 5 }, { x: 16, y: 3 });
    expect(second).toEqual(first);
    expect(getRouteCacheSize()).toBe(1);

    // Mutating returned path must not corrupt the cached copy
    second.path[0].x = 999;
    const third = findShortestPath(f4, { x: 6, y: 5 }, { x: 16, y: 3 });
    expect(third.path[0].x).toBe(6);
  });

  it('enforces zero off-campus coordinates and strips sensitive fields under storage fault scenarios', () => {
    const wiped = disconnectOutsideOffice(createInitialGeofence());
    expect(wiped.inOfficeGeofence).toBe(false);
    expect(wiped.deskCoords).toBeNull();

    const sanitized = sanitizeStateForLocalStorage({
      theme: 'dark',
      geofence: wiped,
      safetyReports: [
        {
          caseId: 'FP-SAFE-9999',
          category: 'HARASSMENT_OR_DISRESPECT',
          reporterLabel: 'Anonymous',
          summary: 'SECRET_PII_SHOULD_NOT_PERSIST',
          submittedAtIso: new Date().toISOString(),
          resolutionStatus: 'RECEIVED',
        },
      ],
      activeTrip: {
        id: 'trip-1',
        mode: 'PERSONAL_CAB',
        cabNumber: 'KA-01-XX-0001',
        driverName: 'Driver',
        otp: '4821',
        destination: 'Home',
        status: 'IN_TRANSIT',
        liveShareUrl: 'https://track.example.com/private-secret-ride',
      },
    } as any);

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('SECRET_PII_SHOULD_NOT_PERSIST');
    expect(serialized).not.toContain('private-secret-ride');
  });

  it('enforces PostgreSQL 17 RLS, wipe receipt RPC, and safety audit log contracts in migrations', () => {
    const combined = `${baseSql}\n${hardeningSql}`;

    // Every public table must enable RLS
    const createdTables = [...combined.matchAll(/create table(?: if not exists)? public\.(\w+)/gi)].map(
      (m) => m[1],
    );
    expect(createdTables.length).toBeGreaterThanOrEqual(7);
    for (const table of createdTables) {
      expect(combined).toContain(`alter table public.${table} enable row level security`);
    }

    // Zero anon grants on any table
    expect(combined.toLowerCase()).not.toMatch(/grant\s+[^;]*\bto\s+anon\b/);

    // Wave 1 hardening primitives present
    expect(combined).toContain('function public.wipe_my_presence()');
    expect(combined).toContain('public.safety_audit_log');
    expect(combined).toContain('digest_version');
    expect(combined).toContain('pod_messages_delete_own');
  });

  it('whitelists Amplify Gen 3 backend domains in index.html CSP connect-src (prevents Failed to fetch)', () => {
    expect(indexHtml).toContain('https://*.amplify.app');
    expect(indexHtml).toContain('https://*.backend.amplify.app');
    expect(indexHtml).toContain("object-src 'none'");
  });

  it('enforces immediate modal close on persona sign-in and full Amplify Gen 3 store wiring', () => {
    // AuthAccountModal closes immediately via finishAuthAndClose, supports Gen 3 email auth & sign-out
    expect(authModalSrc).toContain('finishAuthAndClose()');
    expect(authModalSrc).toContain('gen3SignInEmail');
    expect(authModalSrc).toContain('gen3SignUpEmail');
    expect(authModalSrc).toContain('gen3SignOut()');
    expect(authModalSrc).not.toContain('window.setTimeout(() => onClose()');

    // FloorPulseStore wires live Gen 3 session hydration, wipe receipt RPC, and isCloudLive
    expect(storeSrc).toContain('gen3GetSession()');
    expect(storeSrc).toContain('gen3WipePresenceWithReceipt()');
    expect(storeSrc).toContain('gen3UpsertPresence(');
    expect(storeSrc).toContain('isCloudLive: isAmplifyGen3Configured() || isCloudApiConfigured()');
  });

  it('closes pod self-join exploit, strips owner_id in EthicsDesk queue, and enforces honest SOS & Safety UI', () => {
    // P0 PostgreSQL 17 RLS fixes
    expect(p0Sql).toContain('private.pod_exists');
    expect(p0Sql).toContain('pod_members_insert_new_pod_or_invited');
    expect(p0Sql).toContain('safety_select_owner_only');
    expect(p0Sql).toContain('function public.get_ethics_safety_queue()');

    // Honest SOS: real tel:112 link, zero fake "Alerted 24x7 Security Desk" or fake +91-80-4000-9911
    expect(commuteDrawerSrc).toContain('href="tel:112"');
    expect(commuteDrawerSrc).not.toContain('Alerted 24x7 Security Desk');
    expect(commuteDrawerSrc).not.toContain('4000-9911');
    expect(safetyModalSrc).toContain('href="tel:112"');
    expect(safetyModalSrc).toContain('gen3SubmitSafetyReport');
    expect(safetyModalSrc).toContain('Demo Only — Not Sent');
    expect(safetyModalSrc).not.toContain('4000-9922');

    // Homepage advertises Amplify Gen 3 Postgres 17 RLS (zero legacy Cognito/DynamoDB copy)
    expect(homeLandingSrc).toContain('Amplify Gen 3');
    expect(homeLandingSrc).not.toContain('DynamoDB');
    expect(homeLandingSrc).not.toContain('Sign In with Cognito');
  });

  it('enforces multiplayer live logout grace window (3m) and mark_presence_logged_out() RPC in SQL & UI', () => {
    expect(multiplayerSql).toContain('logged_out_at');
    expect(multiplayerSql).toContain("'LOGGED_OUT'");
    expect(multiplayerSql).toContain("interval '3 minutes'");
    expect(multiplayerSql).toContain('function public.mark_presence_logged_out()');
    expect(authModalSrc).toContain('gen3MarkLoggedOut()');
  });

  it('keeps email/password Sign In & Sign Up enabled on Amplify Gen 3 and keeps Architecture console canonical', () => {
    expect(authModalSrc).toContain('const authReady = gen3Ready || cognitoReady');
    expect(authModalSrc).not.toContain('disabled={busy || !cognitoReady}');
    expect(liveArchSrc).toContain('us-east-1');
    expect(liveArchSrc).toContain('aurora-pg17');
    expect(liveArchSrc).toContain('break-all');
    expect(liveArchSrc).not.toContain('On-Demand DynamoDB');
    expect(liveArchSrc).not.toContain('ap-south-1');
    expect(liveArchSrc).not.toContain('amplify-gen2');
    expect(safetyModalSrc).not.toContain('allow.owner()');
  });

  it('enforces PostgreSQL 17 RLS for live multiplayer campus chat & supports live peers in QuickMapChatDrawer', () => {
    expect(liveChatSql).toContain('alter table public.campus_live_messages enable row level security');
    expect(liveChatSql).toContain('revoke all on public.campus_live_messages from public, anon');
    expect(liveChatSql).toContain('recipient_id = (select auth.uid())');
    expect(quickChatSrc).toContain('liveCampusPeers');
    expect(quickChatSrc).toContain('sendLiveCampusMessage');

    // Keep-alive workflow pings real Amplify Gen 3 production & /health daily (prevents 7-day Basic plan auto-pause)
    expect(keepaliveYml).toContain('https://floorpulse.amplify.app');
    expect(keepaliveYml).toContain('https://floorpulse.backend.amplify.app/health');
    expect(keepaliveYml).not.toContain('ap-south-1');
  });
});
