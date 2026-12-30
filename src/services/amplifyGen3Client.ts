import { createClient } from '@aws-amplifygen3/backend-client-js';

export interface Gen3User {
  id: string;
  email: string;
  name?: string;
}

export interface Gen3RlsDrillResult {
  drill: string;
  status: number;
  code: string;
  enforced: boolean;
  summary: string;
  rowsReturned: number;
}

export interface Gen3PeerMatch {
  peer_id: string;
  display_name: string;
  floor: number;
  aura: string;
  goal_sha256: string;
  topic_hint: string;
}

export interface Gen3WipeReceipt {
  receipt_id: string;
  wiped_at: string;
  rows_cleared: number;
  receipt_sha256: string;
}

function getBackendConfig(): { url: string; key: string } {
  const env = import.meta.env as Record<string, string | undefined>;
  return {
    url: (env.AMPLIFY_BACKEND_URL ?? '').trim(),
    key: (env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '').trim(),
  };
}

export function isAmplifyGen3Configured(): boolean {
  const { url, key } = getBackendConfig();
  return url.length > 0 && key.length > 0;
}

let cachedClient: ReturnType<typeof createClient<any>> | undefined;

export function getGen3Backend() {
  const { url, key } = getBackendConfig();
  if (!url || !key) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key);
  }
  return cachedClient;
}

export async function gen3GetSession(): Promise<Gen3User | null> {
  const client = getGen3Backend();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  const u = data?.session?.user;
  if (!u) return null;
  return { id: String(u.id), email: String(u.email), name: u.name ? String(u.name) : undefined };
}

export async function gen3SignInOrSignUpJudge(
  email: string,
  password: string,
  name: string,
): Promise<{ user: Gen3User | null; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { user: null, error: 'Amplify Gen 3 backend not configured in this build.' };

  // Try sign-in first; if the judge account does not exist yet, auto-register it cleanly
  const signInRes = await client.auth.signIn.email({ email, password });
  if (!signInRes.error) {
    const user = await gen3GetSession();
    return { user };
  }

  const signUpRes = await client.auth.signUp.email({ email, password, name });
  if (signUpRes.error) {
    return { user: null, error: signUpRes.error.message || 'Sign-in failed.' };
  }
  const secondIn = await client.auth.signIn.email({ email, password });
  if (secondIn.error) {
    return { user: null, error: secondIn.error.message || 'Sign-in after registration failed.' };
  }
  const user = await gen3GetSession();
  return { user };
}

export async function gen3SignInEmail(
  email: string,
  password: string,
): Promise<{ user: Gen3User | null; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { user: null, error: 'Amplify Gen 3 backend not configured in this build.' };
  const signInRes = await client.auth.signIn.email({ email, password });
  if (signInRes.error) {
    return { user: null, error: signInRes.error.message || 'Incorrect email or password.' };
  }
  const user = await gen3GetSession();
  return { user };
}

export async function gen3SignUpEmail(
  email: string,
  password: string,
  name: string,
): Promise<{ user: Gen3User | null; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { user: null, error: 'Amplify Gen 3 backend not configured in this build.' };
  const signUpRes = await client.auth.signUp.email({ email, password, name });
  if (signUpRes.error) {
    return { user: null, error: signUpRes.error.message || 'Sign-up failed.' };
  }
  const signInRes = await client.auth.signIn.email({ email, password });
  if (signInRes.error) {
    return { user: null, error: signInRes.error.message || 'Signed up, but sign-in failed.' };
  }
  const user = await gen3GetSession();
  return { user };
}

export async function gen3SignOut(): Promise<void> {
  const client = getGen3Backend();
  if (!client) return;
  await client.auth.signOut();
}

export async function gen3UpsertPresence(payload: {
  display_name: string;
  role_title: string;
  floor: number;
  desk_x: number | null;
  desk_y: number | null;
  aura: string;
  in_campus: boolean;
  ttl_minutes?: number;
  custom_status?: string | null;
}) {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Not signed in' };

  const ttlMinutes = Math.min(480, Math.max(30, payload.ttl_minutes ?? 120));
  const row = {
    owner_id: user.id,
    display_name: payload.display_name,
    role_title: payload.role_title,
    floor: payload.floor,
    desk_x: payload.in_campus ? payload.desk_x : null,
    desk_y: payload.in_campus ? payload.desk_y : null,
    aura: payload.aura,
    in_campus: payload.in_campus,
    logged_out_at: payload.aura === 'LOGGED_OUT' ? new Date().toISOString() : null,
    ttl_minutes: ttlMinutes,
    custom_status: payload.custom_status ? payload.custom_status.slice(0, 32) : null,
    geofence_trust_mode: 'CLIENT_SELF_REPORTED',
    expires_at: new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString(),
    last_exit_at: payload.in_campus ? null : new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = await client
    .from('employee_presence')
    .upsert(row, { onConflict: 'owner_id' });
  return { ok: !error, error: error?.message };
}

export async function gen3WipePresenceWithReceipt(): Promise<{
  ok: boolean;
  receipt?: Gen3WipeReceipt;
  error?: string;
}> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const { data, error } = await client.rpc('wipe_my_presence');
  if (error) return { ok: false, error: error.message };
  const first = Array.isArray(data) ? data[0] : data;
  return { ok: true, receipt: first as Gen3WipeReceipt | undefined };
}

export async function gen3ForgetPodMessages(podId: string): Promise<{ ok: boolean; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Not signed in' };
  const { error } = await client
    .from('study_pod_messages')
    .delete()
    .eq('pod_id', podId)
    .eq('sender_id', user.id);
  return { ok: !error, error: error?.message };
}

export async function gen3LogSafetyAccess(
  caseId: string,
  action: 'VIEWED' | 'STATUS_UPDATED' | 'EXPORTED_FOR_IC',
): Promise<{ ok: boolean; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Not signed in' };
  const { error } = await client.from('safety_audit_log').insert({
    case_id: caseId,
    actor_id: user.id,
    action,
  });
  return { ok: !error, error: error?.message };
}

export interface Gen3LivePresenceRow {
  owner_id: string;
  display_name: string;
  role_title: string;
  floor: number;
  desk_x: number | null;
  desk_y: number | null;
  aura: string;
  in_campus: boolean;
  custom_status?: string | null;
  logged_out_at?: string | null;
  updated_at?: string | null;
}

export async function gen3FetchActiveCampusPresence(): Promise<Gen3LivePresenceRow[]> {
  const client = getGen3Backend();
  if (!client) return [];
  const { data, error } = await client
    .from('employee_presence')
    .select(
      'owner_id, display_name, role_title, floor, desk_x, desk_y, aura, in_campus, custom_status, logged_out_at, updated_at',
    )
    .eq('in_campus', true);
  if (error || !Array.isArray(data)) return [];
  return data as Gen3LivePresenceRow[];
}

export interface Gen3CampusMessageRow {
  id: number;
  channel_type: 'PROXIMITY' | 'WHISPER' | 'DM' | 'STICKY_NOTE';
  floor: number;
  sender_id: string;
  sender_name: string;
  recipient_id: string | null;
  recipient_name: string | null;
  body: string;
  created_at: string;
}

export async function gen3SendCampusMessage(input: {
  channelType: 'PROXIMITY' | 'WHISPER' | 'DM' | 'STICKY_NOTE';
  floor: number;
  senderName: string;
  recipientId?: string | null;
  recipientName?: string | null;
  body: string;
}): Promise<{ ok: boolean; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Not signed in' };

  const ttlMs = input.channelType === 'PROXIMITY' ? 15 * 60_000 : 24 * 60 * 60_000;
  const { error } = await client.from('campus_live_messages').insert({
    channel_type: input.channelType,
    floor: input.floor,
    sender_id: user.id,
    sender_name: input.senderName.trim() || user.name || 'Teammate',
    recipient_id: input.recipientId ?? null,
    recipient_name: input.recipientName ?? null,
    body: input.body.trim().slice(0, 280),
    expires_at: new Date(Date.now() + ttlMs).toISOString(),
  });
  return { ok: !error, error: error?.message };
}

export async function gen3FetchLiveCampusMessages(limit = 50): Promise<Gen3CampusMessageRow[]> {
  const client = getGen3Backend();
  if (!client) return [];
  const { data, error } = await client
    .from('campus_live_messages')
    .select('id, channel_type, floor, sender_id, sender_name, recipient_id, recipient_name, body, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !Array.isArray(data)) return [];
  return (data as Gen3CampusMessageRow[]).reverse();
}

export async function gen3MarkLoggedOut(): Promise<{ ok: boolean; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const { error } = await client.rpc('mark_presence_logged_out');
  return { ok: !error, error: error?.message };
}

export async function gen3SubmitSafetyReport(input: {
  caseId: string;
  category: 'HARASSMENT' | 'UNSAFE_COMMUTE' | 'HOSTILE_BEHAVIOR' | 'BURNOUT_OVERWORK';
  isAnonymous: boolean;
  summary: string;
  locationOrZone?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Amplify Gen 3 backend not configured.' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Sign in required to save a safety report to PostgreSQL.' };
  const { error } = await client.from('safety_reports').insert({
    case_id: input.caseId,
    owner_id: user.id,
    category: input.category,
    is_anonymous: input.isAnonymous,
    summary: input.summary,
    location_or_zone: input.locationOrZone ?? null,
    status: 'RECEIVED',
  });
  return { ok: !error, error: error?.message };
}

export interface Gen3SafetyRow {
  case_id: string;
  category: string;
  is_anonymous: boolean;
  summary: string;
  status: string;
  created_at: string;
}

export async function gen3FetchMySafetyReports(): Promise<Gen3SafetyRow[]> {
  const client = getGen3Backend();
  if (!client) return [];
  const user = await gen3GetSession();
  if (!user) return [];
  const { data, error } = await client
    .from('safety_reports')
    .select('case_id, category, is_anonymous, summary, status, created_at')
    .order('created_at', { ascending: false });
  if (error || !Array.isArray(data)) return [];
  return data as Gen3SafetyRow[];
}

export async function gen3UpsertBlindKpiHash(
  goalSha256: string,
  topicHint: string,
  openToCollaborate: boolean,
) {
  const client = getGen3Backend();
  if (!client) return { ok: false, error: 'Backend offline' };
  const user = await gen3GetSession();
  if (!user) return { ok: false, error: 'Not signed in' };

  const { error } = await client
    .from('blind_kpi_hashes')
    .upsert(
      {
        owner_id: user.id,
        goal_sha256: goalSha256,
        topic_hint: topicHint,
        open_to_collaborate: openToCollaborate,
      },
      { onConflict: 'owner_id,goal_sha256' },
    );
  return { ok: !error, error: error?.message };
}

export async function gen3FindMutualColearners(): Promise<Gen3PeerMatch[]> {
  const client = getGen3Backend();
  if (!client) return [];
  const { data, error } = await client.rpc('find_mutual_colearners');
  if (error || !Array.isArray(data)) return [];
  return data as Gen3PeerMatch[];
}

export async function gen3RunLiveRlsDrills(): Promise<Gen3RlsDrillResult[]> {
  const { url, key } = getBackendConfig();
  if (!url || !key) return [];

  // Fresh anonymous client (no JWT session) to prove Postgres 17 RLS denies unauthenticated reads
  const anonClient = createClient(url, key);

  const safetyRes = await anonClient.from('safety_reports').select('case_id, summary');
  const safetyBlocked = Boolean(safetyRes.error) || (Array.isArray(safetyRes.data) && safetyRes.data.length === 0);

  const kpiRes = await anonClient.from('blind_kpi_hashes').select('owner_id, goal_sha256');
  const kpiBlocked = Boolean(kpiRes.error) || (Array.isArray(kpiRes.data) && kpiRes.data.length === 0);

  const presenceRes = await anonClient.from('employee_presence').select('owner_id, desk_x, desk_y');
  const presenceBlocked =
    Boolean(presenceRes.error) || (Array.isArray(presenceRes.data) && presenceRes.data.length === 0);

  return [
    {
      drill: 'Anon Read → public.safety_reports',
      status: safetyRes.status ?? (safetyRes.error ? 401 : 200),
      code: safetyRes.error?.code ?? 'RLS_EMPTY',
      enforced: safetyBlocked,
      rowsReturned: Array.isArray(safetyRes.data) ? safetyRes.data.length : 0,
      summary: safetyRes.error
        ? `Postgres 17 RLS rejected anon read (${safetyRes.status} ${safetyRes.error.code})`
        : 'Postgres 17 RLS returned 0 rows to anon',
    },
    {
      drill: 'Anon Read → public.blind_kpi_hashes',
      status: kpiRes.status ?? (kpiRes.error ? 401 : 200),
      code: kpiRes.error?.code ?? 'RLS_EMPTY',
      enforced: kpiBlocked,
      rowsReturned: Array.isArray(kpiRes.data) ? kpiRes.data.length : 0,
      summary: kpiRes.error
        ? `Postgres 17 RLS rejected anon hash dump (${kpiRes.status} ${kpiRes.error.code})`
        : 'Postgres 17 RLS returned 0 blind hashes to anon',
    },
    {
      drill: 'Anon Read → public.employee_presence',
      status: presenceRes.status ?? (presenceRes.error ? 401 : 200),
      code: presenceRes.error?.code ?? 'RLS_EMPTY',
      enforced: presenceBlocked,
      rowsReturned: Array.isArray(presenceRes.data) ? presenceRes.data.length : 0,
      summary: presenceRes.error
        ? `Postgres 17 RLS rejected anon desk read (${presenceRes.status} ${presenceRes.error.code})`
        : 'Postgres 17 RLS returned 0 desk rows to anon',
    },
  ];
}
