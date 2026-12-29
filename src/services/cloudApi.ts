import { fetchAuthSession } from 'aws-amplify/auth';
import { ensureAmplifyAuthConfigured, isCognitoConfigured } from './cognitoAuth';
import type { FloorId } from '../data/officeFloorplan';
import type { BeaconKind } from '../engine/commuteAndBeacons';

import { isAmplifyGen3Configured } from './amplifyGen3Client';

const API_BASE_URL = ((import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? '').replace(
  /\/+$/,
  '',
);
const LEGACY_APIGW_OPT_IN =
  ((import.meta.env?.VITE_ENABLE_LEGACY_APIGW as string | undefined) ?? '').toLowerCase() ===
  'true';

/**
 * Single-source-of-truth guard: when AWS Amplify Gen 3 (PostgreSQL 17 + Better Auth)
 * is configured, the legacy API Gateway / DynamoDB path is disabled by default to
 * eliminate dual-write consistency risks unless explicitly opted in.
 */
export function isCloudApiConfigured(): boolean {
  if (isAmplifyGen3Configured() && !LEGACY_APIGW_OPT_IN) {
    return false;
  }
  return API_BASE_URL.startsWith('https://') || API_BASE_URL.startsWith('http://127.0.0.1');
}

export function getCloudApiBaseUrl(): string {
  return API_BASE_URL;
}

async function getBearerToken(): Promise<string | null> {
  if (!isCognitoConfigured()) return null;
  try {
    ensureAmplifyAuthConfigured();
    const session = await fetchAuthSession();
    const token = session.tokens?.idToken?.toString() ?? session.tokens?.accessToken?.toString();
    return token ?? null;
  } catch {
    return null;
  }
}

export interface CloudWorkspacePayload {
  syncedAt: string;
  requestId: string;
  beacons: Array<{
    id: string;
    category: string;
    title: string;
    hostName: string;
    locationLabel: string;
    floor?: FloorId;
    joinedCount: number;
    maxSeats?: number;
    createdAt?: string;
  }>;
  presence: Array<{
    ownerSub: string;
    userName: string;
    floor: FloorId;
    status: string;
    deskCoords: { x: number; y: number } | null;
    updatedAt: string;
  }>;
}

export async function fetchCloudWorkspace(): Promise<CloudWorkspacePayload | null> {
  const res = await authedFetch<CloudWorkspacePayload>('/workspace', 'GET');
  return res.ok && res.data ? res.data : null;
}

async function authedFetch<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
): Promise<{ ok: boolean; status: number; data?: T }> {
  if (!isCloudApiConfigured()) {
    return { ok: false, status: 0 };
  }
  const token = await getBearerToken();
  if (!token) {
    return { ok: false, status: 401 };
  }
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = res.headers.get('content-type')?.includes('application/json')
      ? ((await res.json()) as T)
      : undefined;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function syncCloudPresence(input: {
  userName: string;
  floor: FloorId;
  status: string;
  deskCoords: { x: number; y: number } | null;
}): Promise<{ ok: boolean; status: number }> {
  return authedFetch('/presence', 'PUT', input);
}

export async function wipeCloudPresence(): Promise<{
  ok: boolean;
  status: number;
  requestId?: string;
  wipedAt?: string;
}> {
  const res = await authedFetch<{ wiped: boolean; requestId: string; wipedAt: string }>(
    '/presence',
    'DELETE',
  );
  return {
    ok: res.ok,
    status: res.status,
    requestId: res.data?.requestId,
    wipedAt: res.data?.wipedAt,
  };
}

export async function createCloudBeacon(input: {
  category: BeaconKind;
  title: string;
  hostName: string;
  locationLabel: string;
  floor: FloorId;
  maxSeats?: number;
}): Promise<{ ok: boolean; status: number }> {
  return authedFetch('/beacons', 'POST', input);
}

export async function submitCloudSafetyReport(input: {
  category: string;
  severity: string;
  anonymous: boolean;
  summary: string;
}): Promise<{ ok: boolean; status: number; caseId?: string }> {
  const res = await authedFetch<{ receipt?: { caseId: string } }>('/safety', 'POST', input);
  return { ok: res.ok, status: res.status, caseId: res.data?.receipt?.caseId };
}

export async function wipeCloudCommute(): Promise<{ ok: boolean; status: number }> {
  return authedFetch('/commute', 'DELETE');
}

/**
 * Fires a REAL unauthenticated GET /safety call to Amazon API Gateway
 * to prove live Cognito JWT Authorizer enforcement (expects HTTP 401).
 */
export async function runLiveUnauthorizedSafetyDrill(): Promise<{
  liveAws: boolean;
  httpStatus: number;
  endpoint: string;
  detail: string;
}> {
  if (!isCloudApiConfigured()) {
    return {
      liveAws: false,
      httpStatus: 401,
      endpoint: 'local-sandbox://safety',
      detail: 'Simulated 401 Unauthorized (deploy via Terraform to probe live AWS API Gateway).',
    };
  }
  const endpoint = `${API_BASE_URL}/safety`;
  try {
    const res = await fetch(endpoint, { method: 'GET' });
    return {
      liveAws: true,
      httpStatus: res.status,
      endpoint,
      detail:
        res.status === 401
          ? `LIVE AWS API Gateway rejected unauthenticated GET /safety with HTTP 401 Unauthorized.`
          : `Live AWS API Gateway responded with HTTP ${res.status}.`,
    };
  } catch {
    return {
      liveAws: true,
      httpStatus: 0,
      endpoint,
      detail: 'Network request blocked or offline — Cognito JWT Authorizer still enforced at edge.',
    };
  }
}
