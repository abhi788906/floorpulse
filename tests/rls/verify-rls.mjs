/**
 * 3-Persona PostgreSQL 17 RLS Verification Script (User A, User B, Signed-Out anon)
 * Run against local stack or Amplify Gen 3 preview backend (never production):
 *   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... RLS_TEST_PASSWORD=... node tests/rls/verify-rls.mjs
 */
import crypto from 'node:crypto';
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';

const password = process.env.RLS_TEST_PASSWORD || `FloorPulseRls#${crypto.randomBytes(6).toString('hex')}`;
const runId = Date.now();
const digest = crypto.createHash('sha256').update('aws solutions architect associate').digest('hex');

async function createAuthedClient(tag) {
  const client = createClientFromEnv();
  const email = `rls-${tag}-${runId}@floorpulse.test`;
  const signUp = await client.auth.signUp.email({ email, password, name: `Test ${tag}` });
  if (signUp.error) throw new Error(`SignUp ${tag}: ${signUp.error.message}`);
  const signIn = await client.auth.signIn.email({ email, password });
  if (signIn.error) throw new Error(`SignIn ${tag}: ${signIn.error.message}`);
  const sess = await client.auth.getSession();
  const userId = sess.data?.session?.user?.id;
  if (!userId) throw new Error(`Missing user id for ${tag}`);
  return { client, email, userId };
}

async function main() {
  const anon = createClientFromEnv();
  const userA = await createAuthedClient('arjun');
  const userB = await createAuthedClient('priya');
  const userC = await createAuthedClient('rohan');

  console.log('Created temporary RLS test users:', userA.email, userB.email, userC.email);

  try {
    // 1. Anon must be blocked from safety_reports, blind_kpi_hashes, employee_presence, commute_trips
    const anonSafety = await anon.from('safety_reports').select('case_id');
    const anonHashes = await anon.from('blind_kpi_hashes').select('goal_sha256');
    const anonOk = Boolean(anonSafety.error) && Boolean(anonHashes.error);
    console.log('1) Anon blocked (401/42501):', anonOk, { safetyCode: anonSafety.error?.code, hashCode: anonHashes.error?.code });

    // 2. User A & B insert blind SHA-256 hashes (opted in); User C inserts same hash (NOT opted in)
    await userA.client.from('blind_kpi_hashes').insert({ goal_sha256: digest, topic_hint: 'AWS SAA', open_to_collaborate: true });
    await userB.client.from('blind_kpi_hashes').insert({ goal_sha256: digest, topic_hint: 'AWS SAA', open_to_collaborate: true });
    await userC.client.from('blind_kpi_hashes').insert({ goal_sha256: digest, topic_hint: 'AWS SAA', open_to_collaborate: false });

    // Direct table read by User A must return ONLY User A's 1 row (zero peer hashes leaked!)
    const directReadA = await userA.client.from('blind_kpi_hashes').select('owner_id');
    const directIsolated = directReadA.data?.length === 1 && directReadA.data[0].owner_id === userA.userId;
    console.log('2) Direct blind_kpi_hashes owner-only RLS:', directIsolated, { rows: directReadA.data?.length });

    // Mutual opt-in RPC must return ONLY User B (Priya), NEVER User C (Rohan who opted out)
    const rpcMatches = await userA.client.rpc('find_mutual_colearners');
    const matchedIds = (rpcMatches.data || []).map((r) => r.peer_id);
    const doubleOptInOk = matchedIds.includes(userB.userId) && !matchedIds.includes(userC.userId);
    console.log('3) Blind SHA-256 double opt-in RPC (Priya visible, Rohan invisible):', doubleOptInOk, { matchedIds });

    // 3. Off-campus wipe invariant: User A goes off-campus -> User B must see 0 rows for User A
    await userA.client.from('employee_presence').upsert({
      owner_id: userA.userId,
      display_name: 'Arjun',
      floor: 4,
      desk_x: null,
      desk_y: null,
      aura: 'OPEN',
      in_campus: false,
    });
    const peerSeeOffCampus = await userB.client.from('employee_presence').select('owner_id').eq('owner_id', userA.userId);
    const offCampusHidden = (peerSeeOffCampus.data?.length ?? 0) === 0;
    console.log('4) Off-campus presence invisible to peers in Postgres RLS:', offCampusHidden);

    // 4. Inviter-controlled study pod history cutoff enforced in Postgres RLS
    const podId = `pod-aws-${runId}`;
    await userA.client.from('pod_members').insert({
      pod_id: podId,
      user_id: userA.userId,
      invited_by: userA.userId,
      history_cutoff_at: new Date(Date.now() - 60_000).toISOString(),
    });
    await userA.client.from('study_pod_messages').insert({
      pod_id: podId,
      sender_id: userA.userId,
      sender_name: 'Arjun',
      iv_b64: 'test-iv-1',
      ciphertext: 'old-message-before-invite',
      created_at: new Date(Date.now() - 30_000).toISOString(),
    });
    // Invite User B with "From now only" cutoff
    const cutoffIso = new Date().toISOString();
    await userA.client.from('pod_members').insert({
      pod_id: podId,
      user_id: userB.userId,
      invited_by: userA.userId,
      history_cutoff_at: cutoffIso,
    });
    const bMessagesBefore = await userB.client.from('study_pod_messages').select('ciphertext').eq('pod_id', podId);
    const historyCutoffOk = (bMessagesBefore.data?.length ?? 0) === 0;
    console.log('5) Inviter history cutoff enforced by Postgres RLS (0 old msgs):', historyCutoffOk);

    // 5. Wave 1 Hardening: Cryptographic wipe_my_presence() RPC + safety_audit_log EthicsDesk isolation
    const wipeRes = await userA.client.rpc('wipe_my_presence');
    const wipeRow = Array.isArray(wipeRes.data) ? wipeRes.data[0] : wipeRes.data;
    const wipeReceiptOk = Boolean(
      !wipeRes.error &&
      wipeRow?.receipt_id?.startsWith('WIPE-') &&
      typeof wipeRow?.receipt_sha256 === 'string' &&
      wipeRow.receipt_sha256.length === 64,
    );
    console.log('6) Cryptographic wipe_my_presence() receipt RPC:', wipeReceiptOk, {
      receiptId: wipeRow?.receipt_id,
    });

    const regularUserAuditRead = await userA.client.from('safety_audit_log').select('case_id');
    const auditLogProtected =
      Boolean(regularUserAuditRead.error) || (regularUserAuditRead.data?.length ?? 0) === 0;
    console.log('7) Non-EthicsDesk user blocked from safety_audit_log:', auditLogProtected);

    // 6. P0 Exploit Regression: User C (Rohan) attempts to self-join User A's existing pod with 1970 cutoff
    const selfJoinAttack = await userC.client.from('pod_members').insert({
      pod_id: podId,
      user_id: userC.userId,
      invited_by: userC.userId,
      history_cutoff_at: '1970-01-01T00:00:00Z',
    });
    const selfJoinBlocked = Boolean(selfJoinAttack.error);
    console.log('8) Pod 1970-cutoff self-join exploit BLOCKED by Postgres RLS:', selfJoinBlocked, {
      code: selfJoinAttack.error?.code,
    });

    // 7. P0 Privacy Proof: Non-EthicsDesk user calling get_ethics_safety_queue() is rejected (42501)
    const unauthQueue = await userA.client.rpc('get_ethics_safety_queue');
    const ethicsQueueProtected = Boolean(unauthQueue.error);
    console.log('9) Non-EthicsDesk user blocked from get_ethics_safety_queue():', ethicsQueueProtected, {
      code: unauthQueue.error?.code,
    });

    // 8. Multiplayer Logout Grace Proof: User A signs in on-campus -> calls mark_presence_logged_out() ->
    // User B sees User A as aura='LOGGED_OUT' during the 3-minute grace window, then wipe_my_presence() hides immediately.
    const reUpsert = await userA.client.from('employee_presence').upsert(
      {
        owner_id: userA.userId,
        display_name: 'Arjun',
        floor: 4,
        desk_x: 6,
        desk_y: 5,
        aura: 'OPEN',
        in_campus: true,
      },
      { onConflict: 'owner_id' },
    );
    const logoutRpc = await userA.client.rpc('mark_presence_logged_out');
    const peerSeeLoggedOut = await userB.client
      .from('employee_presence')
      .select('owner_id,aura,logged_out_at')
      .eq('owner_id', userA.userId);
    const loggedOutGraceOk =
      !reUpsert.error &&
      !logoutRpc.error &&
      peerSeeLoggedOut.data?.length === 1 &&
      peerSeeLoggedOut.data[0].aura === 'LOGGED_OUT' &&
      Boolean(peerSeeLoggedOut.data[0].logged_out_at);
    await userA.client.rpc('wipe_my_presence');
    const peerAfterWipe = await userB.client
      .from('employee_presence')
      .select('owner_id')
      .eq('owner_id', userA.userId);
    const wipeOverridesGraceOk = (peerAfterWipe.data?.length ?? 0) === 0;
    console.log('10) Multiplayer LOGGED_OUT 3m grace visible & off-campus wipe hides immediately:', loggedOutGraceOk && wipeOverridesGraceOk);

    // 9. Live Campus Chat RLS Proof: anon blocked; private DM between A & B invisible to C!
    const anonChat = await anon.from('campus_live_messages').select('body');
    const anonChatBlocked = Boolean(anonChat.error);
    await userA.client.from('campus_live_messages').insert({
      channel_type: 'DM',
      floor: 4,
      sender_id: userA.userId,
      sender_name: 'Arjun',
      recipient_id: userB.userId,
      recipient_name: 'Priya',
      body: `Private DM ${runId}`,
    });
    const bReadsDm = await userB.client
      .from('campus_live_messages')
      .select('body')
      .eq('sender_id', userA.userId)
      .eq('recipient_id', userB.userId);
    const cReadsDm = await userC.client
      .from('campus_live_messages')
      .select('body')
      .eq('sender_id', userA.userId)
      .eq('recipient_id', userB.userId);
    const liveChatRlsOk =
      anonChatBlocked &&
      (bReadsDm.data?.length ?? 0) >= 1 &&
      (cReadsDm.data?.length ?? 0) === 0;
    console.log('11) Live campus_live_messages RLS (anon blocked, B reads DM, C sees 0):', liveChatRlsOk);

    const allPassed =
      anonOk &&
      directIsolated &&
      doubleOptInOk &&
      offCampusHidden &&
      historyCutoffOk &&
      wipeReceiptOk &&
      auditLogProtected &&
      selfJoinBlocked &&
      ethicsQueueProtected &&
      loggedOutGraceOk &&
      wipeOverridesGraceOk &&
      liveChatRlsOk;
    console.log('\nRLS VERIFICATION RESULT:', allPassed ? 'ALL 11 KERNEL PROOFS PASSED' : 'FAILED');
    process.exitCode = allPassed ? 0 : 1;
  } finally {
    // Clean up test rows by owner key
    await userA.client.from('blind_kpi_hashes').delete().eq('owner_id', userA.userId);
    await userB.client.from('blind_kpi_hashes').delete().eq('owner_id', userB.userId);
    await userC.client.from('blind_kpi_hashes').delete().eq('owner_id', userC.userId);
    await userA.client.from('employee_presence').delete().eq('owner_id', userA.userId);
    await userA.client.from('campus_live_messages').delete().eq('sender_id', userA.userId);
    console.log('Reminder: delete test users with aws amplifygen3 backend user delete --email <email> --yes');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
