# ADR-0002: Client-Side Geofence Trigger Backed by Server-Side RLS Expiry

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
Web browsers cannot cryptographically attest Wi-Fi SSIDs, and client-reported GPS coordinates can be spoofed by a determined user. Claiming a browser geofence as a "hard security boundary" is inaccurate.

## Decision
1. Position the 180m Haversine geofence explicitly as a **client-side privacy safeguard** (`geofence_trust_mode = 'CLIENT_SELF_REPORTED'`) that triggers immediate local wipe (`deskCoords = null`).
2. Enforce the true **server-side privacy boundary** in PostgreSQL 17:
   - `CHECK (in_campus = true OR (desk_x IS NULL AND desk_y IS NULL))`
   - Configurable TTL (`ttl_minutes` 30–480m) enforced in the `SELECT` RLS policy (`expires_at > now()`)
   - `public.wipe_my_presence()` RPC returning a verifiable SHA-256 wipe receipt.

## Consequences
- Even if a client crashes, loses network, or fails to send a logout event, PostgreSQL 17 automatically stops returning the user's presence row once `expires_at` passes.
