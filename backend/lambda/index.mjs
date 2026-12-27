import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import crypto from 'node:crypto';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME || 'floorpulse-prod-workspace';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function respond(statusCode, body) {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  };
}

function getJwtSub(event) {
  return event?.requestContext?.authorizer?.jwt?.claims?.sub || null;
}

function getJwtEmail(event) {
  return event?.requestContext?.authorizer?.jwt?.claims?.email || '';
}

function isEthicsDeskReviewer(event) {
  const raw = event?.requestContext?.authorizer?.jwt?.claims?.['cognito:groups'];
  if (Array.isArray(raw)) return raw.includes('EthicsDesk');
  if (typeof raw === 'string') return raw.includes('EthicsDesk');
  return false;
}

function parseBody(event) {
  if (!event?.body) return {};
  try {
    return typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
  } catch {
    return null;
  }
}

function isSafeHttpsUrl(raw) {
  if (!raw) return true;
  try {
    const parsed = new URL(String(raw).trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function handler(event) {
  const method = event?.requestContext?.http?.method || 'GET';
  const rawPath = event?.rawPath || '/';
  const requestId = event?.requestContext?.requestId || crypto.randomUUID();

  try {
    // Public health check
    if (method === 'GET' && rawPath === '/health') {
      return respond(200, {
        ok: true,
        service: 'floorpulse-serverless-api',
        region: process.env.AWS_REGION || 'ap-south-1',
        timestamp: new Date().toISOString(),
        requestId,
      });
    }

    // All routes below (including GET /workspace) require verified Amazon Cognito JWT
    const sub = getJwtSub(event);
    if (!sub) {
      return respond(401, {
        error: 'UNAUTHORIZED',
        message: 'Valid Amazon Cognito JWT required for all workspace, presence, and safety endpoints.',
        requestId,
      });
    }

    // Authenticated-only workspace state (NEVER exposes SAFETY or COMMUTE records)
    if (method === 'GET' && rawPath === '/workspace') {
      const [beaconsRes, presenceRes, chatRes] = await Promise.all([
        ddb.send(
          new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: 'PK = :pk',
            ExpressionAttributeValues: { ':pk': 'BEACON' },
            Limit: 30,
          }),
        ),
        ddb.send(
          new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: 'PK = :pk',
            ExpressionAttributeValues: { ':pk': 'PRESENCE' },
            Limit: 50,
          }),
        ),
        ddb.send(
          new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: 'PK = :pk',
            ExpressionAttributeValues: { ':pk': 'CHAT#pod-cloudsec' },
            ScanIndexForward: false,
            Limit: 30,
          }),
        ),
      ]);

      const nowSec = Math.floor(Date.now() / 1000);
      const activeBeacons = (beaconsRes.Items || []).filter(
        (item) => !item.expiresAt || item.expiresAt > nowSec,
      );

      return respond(200, {
        syncedAt: new Date().toISOString(),
        requestId,
        beacons: activeBeacons,
        presence: presenceRes.Items || [],
        chatCiphertexts: (chatRes.Items || []).reverse(),
      });
    }

    const body = parseBody(event);
    if (body === null) {
      return respond(400, { error: 'INVALID_JSON', message: 'Malformed JSON body.', requestId });
    }

    // POST /beacons — Create a TTL-expiring Culture Beacon
    if (method === 'POST' && rawPath === '/beacons') {
      const title = String(body.title || '').trim().slice(0, 120);
      const locationLabel = String(body.locationLabel || 'Pantry Hub').trim().slice(0, 80);
      const category = ['COFFEE_GUPSHUP', 'SWEETS_SHARE', 'OFFICE_EVENT'].includes(body.category)
        ? body.category
        : 'COFFEE_GUPSHUP';
      const maxSeats = Math.min(Math.max(Number(body.maxSeats) || 12, 2), 50);

      if (!title) {
        return respond(400, { error: 'VALIDATION_ERROR', message: 'Beacon title is required.' });
      }

      const id = `beacon-${crypto.randomUUID().slice(0, 8)}`;
      const nowSec = Math.floor(Date.now() / 1000);
      const item = {
        PK: 'BEACON',
        SK: id,
        id,
        category,
        title,
        hostName: String(body.hostName || 'Verified Employee').trim().slice(0, 60),
        locationLabel,
        floor: ['F1', 'F4', 'F5'].includes(body.floor) ? body.floor : 'F4',
        joinedCount: 1,
        maxSeats,
        joinedSubs: [sub],
        ownerSub: sub,
        createdAt: new Date().toISOString(),
        expiresAt: nowSec + 4 * 3600, // 4-hour DynamoDB TTL auto-expiry
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return respond(201, { beacon: item, requestId });
    }

    // POST /beacons/{id}/join — Toggle RSVP with capacity guard
    const joinMatch = method === 'POST' ? rawPath.match(/^\/beacons\/([a-zA-Z0-9_-]+)\/join$/) : null;
    if (joinMatch) {
      const beaconId = joinMatch[1];
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'BEACON', SK: beaconId } }),
      );
      if (!existing.Item) {
        return respond(404, { error: 'NOT_FOUND', message: 'Beacon not found.' });
      }
      const joinedSubs = Array.isArray(existing.Item.joinedSubs) ? existing.Item.joinedSubs : [];
      const alreadyJoined = joinedSubs.includes(sub);
      if (!alreadyJoined && joinedSubs.length >= (existing.Item.maxSeats || 12)) {
        return respond(409, { error: 'BEACON_FULL', message: 'Beacon has reached seat capacity.' });
      }
      const nextSubs = alreadyJoined
        ? joinedSubs.filter((s) => s !== sub)
        : [...joinedSubs, sub];

      const updated = await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: 'BEACON', SK: beaconId },
          UpdateExpression: 'SET joinedSubs = :subs, joinedCount = :cnt',
          ExpressionAttributeValues: {
            ':subs': nextSubs,
            ':cnt': nextSubs.length,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );
      return respond(200, { beacon: updated.Attributes, requestId });
    }

    // POST /chat — Store AES-256-GCM ciphertext ONLY (zero plaintext stored in DynamoDB)
    if (method === 'POST' && rawPath === '/chat') {
      const channelId = String(body.channelId || 'pod-cloudsec').replace(/[^a-zA-Z0-9_-]/g, '');
      const iv = String(body.iv || '').trim();
      const ciphertext = String(body.ciphertext || '').trim();
      if (!iv || !ciphertext) {
        return respond(400, {
          error: 'ENCRYPTION_REQUIRED',
          message: 'Server accepts AES-256-GCM ciphertext + iv only. Plaintext is rejected.',
        });
      }

      const id = `msg-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const item = {
        PK: `CHAT#${channelId}`,
        SK: id,
        id,
        channelId,
        senderName: String(body.senderName || 'Verified Employee').trim().slice(0, 60),
        senderSub: sub,
        iv,
        ciphertext,
        timestampIso: new Date().toISOString(),
        expiresAt: Math.floor(Date.now() / 1000) + 7 * 86400, // 7-day TTL
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return respond(201, { message: item, requestId });
    }

    // PUT /presence — Ephemeral in-office presence (2-hour TTL auto-expiry)
    if (method === 'PUT' && rawPath === '/presence') {
      const floor = ['F1', 'F4', 'F5'].includes(body.floor) ? body.floor : 'F4';
      const item = {
        PK: 'PRESENCE',
        SK: sub,
        ownerSub: sub,
        userName: String(body.userName || 'Verified Employee').trim().slice(0, 60),
        floor,
        status: String(body.status || 'IN_OFFICE').slice(0, 24),
        deskCoords: body.deskCoords && typeof body.deskCoords.x === 'number' && typeof body.deskCoords.y === 'number'
          ? { x: Math.round(body.deskCoords.x), y: Math.round(body.deskCoords.y) }
          : null,
        updatedAt: new Date().toISOString(),
        expiresAt: Math.floor(Date.now() / 1000) + 2 * 3600, // 2-hour TTL
      };
      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return respond(200, { presence: item, requestId });
    }

    // DELETE /presence — Hard Server-Side Auto-Wipe on leaving office geofence
    if (method === 'DELETE' && rawPath === '/presence') {
      await ddb.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { PK: 'PRESENCE', SK: sub },
        }),
      );
      return respond(200, {
        wiped: true,
        deskCoords: null,
        wipedAt: new Date().toISOString(),
        requestId,
      });
    }

    // GET /safety — Owner-scoped for employees (PK = SAFETY#<jwt.sub>);
    // verified Cognito EthicsDesk group members may read anonymized SAFETY_DESK queue.
    if (method === 'GET' && rawPath === '/safety') {
      const reviewer = isEthicsDeskReviewer(event);
      const pk = reviewer ? 'SAFETY_DESK' : `SAFETY#${sub}`;
      const res = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': pk },
          Limit: 25,
        }),
      );
      return respond(200, {
        reports: res.Items || [],
        accessScope: reviewer ? 'ETHICS_DESK_GROUP' : 'OWNER_ONLY',
        requestId,
      });
    }

    // POST /safety — Writes owner-scoped receipt + anonymized EthicsDesk triage copy (zero reporter sub leaked)
    if (method === 'POST' && rawPath === '/safety') {
      const summary = String(body.summary || '').trim().slice(0, 1000);
      if (!summary) {
        return respond(400, { error: 'VALIDATION_ERROR', message: 'Report summary is required.' });
      }
      const anonymous = body.anonymous !== false;
      const caseId = `FP-SAFE-${crypto.randomInt(1000, 9999)}`;
      const baseRecord = {
        caseId,
        category: String(body.category || 'HARASSMENT_OR_CONDUCT').slice(0, 48),
        severity: String(body.severity || 'HIGH').slice(0, 24),
        anonymous,
        reporterIdentity: anonymous ? 'ANONYMOUS_STRIPPED' : getJwtEmail(event),
        summary,
        resolutionStatus: 'RECEIVED',
        submittedAt: new Date().toISOString(),
      };
      await Promise.all([
        ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: { PK: `SAFETY#${sub}`, SK: caseId, ...baseRecord } })),
        ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: { PK: 'SAFETY_DESK', SK: caseId, ...baseRecord } })),
      ]);
      return respond(201, { receipt: baseRecord, ownerIsolated: true, requestId });
    }

    // PUT /commute — Owner-scoped Safe Commute trip with server-side HTTPS validation
    if (method === 'PUT' && rawPath === '/commute') {
      if (body.rideShareUrl && !isSafeHttpsUrl(body.rideShareUrl)) {
        return respond(400, {
          error: 'INVALID_URL_SCHEME',
          message: 'Only https:// ride share URLs are accepted.',
        });
      }
      const item = {
        PK: `COMMUTE#${sub}`,
        SK: 'ACTIVE',
        provider: String(body.provider || 'COMPANY_CAB').slice(0, 32),
        driverName: String(body.driverName || '').slice(0, 60),
        vehiclePlate: String(body.vehiclePlate || '').slice(0, 24),
        rideShareUrl: body.rideShareUrl ? String(body.rideShareUrl).trim() : '',
        status: String(body.status || 'EN_ROUTE').slice(0, 24),
        updatedAt: new Date().toISOString(),
        expiresAt: Math.floor(Date.now() / 1000) + 6 * 3600,
      };
      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
      return respond(200, { trip: item, requestId });
    }

    // DELETE /commute — Server-side wipe on "I've Reached Home Safely"
    if (method === 'DELETE' && rawPath === '/commute') {
      await ddb.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { PK: `COMMUTE#${sub}`, SK: 'ACTIVE' },
        }),
      );
      return respond(200, {
        wiped: true,
        reachedHomeAt: new Date().toISOString(),
        requestId,
      });
    }

    return respond(404, { error: 'ROUTE_NOT_FOUND', method, path: rawPath, requestId });
  } catch (err) {
    console.error('FloorPulse API error:', err);
    return respond(500, { error: 'INTERNAL_ERROR', requestId });
  }
}
