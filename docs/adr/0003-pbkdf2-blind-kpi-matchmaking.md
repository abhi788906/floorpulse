# ADR-0003: PBKDF2-Salted & Epoch-Versioned Blind KPI Matchmaking

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
A raw unsalted `SHA-256(goal)` digest of common workplace goals (e.g., `aws-solutions-architect-certification`) can be reversed via a small precomputed dictionary if leaked.

## Decision
1. Upgrade `src/engine/kpiMatcher.ts` to derive blind digests via **Web Crypto PBKDF2-HMAC-SHA256 (100,000 iterations)** using a quarterly-rotating domain salt (`floorpulse:v2:<YYYY-Q#>`).
2. Store `digest_version` (`smallint`, default `2`) alongside each row in `public.blind_kpi_hashes`.
3. Keep `public.blind_kpi_hashes` under strict owner-only `SELECT` RLS (`owner_id = auth.uid()`), allowing peer discovery **only** through the `SECURITY DEFINER` RPC `public.find_mutual_colearners()` when both peers set `open_to_collaborate = true`.

## Consequences
- Prevents offline rainbow-table / dictionary attacks and supports clean quarterly digest rotation.
