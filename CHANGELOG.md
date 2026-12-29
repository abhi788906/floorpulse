# Changelog

All notable changes to **FloorPulse** are documented in this file following [Semantic Versioning](https://semver.org/).

## [1.1.0] — 2026-12-29
### Added
- **Wave 1 Privacy & RLS Hardening (`migrations/20261229120000_hardening_audit_and_ttl.sql`):**
  - Configurable presence TTL (`30–480` min), optional 32-char custom status, and honest `CLIENT_SELF_REPORTED` geofence trust mode.
  - `public.wipe_my_presence()` PostgreSQL 17 RPC returning a copyable cryptographic SHA-256 wipe receipt.
  - `digest_version` column + Web Crypto **PBKDF2-HMAC-SHA256 (100,000 iterations)** quarterly-salted blind KPI digests.
  - `pod_messages_delete_own` RLS policy enabling "Forget this conversation" hard-delete.
  - Append-only `public.safety_audit_log` table tracking EthicsDesk case access.
- **Jurisdiction-Aware Safety Shield:** India (PoSH Act 2013), US (EEOC), and EU/UK (GDPR) guidance + 90-day post-resolution retention disclosure.
- **Career Mindmap Export:** 1-click employee-initiated Markdown export (`.md`).
- **Accessibility & Performance (Wave 2):**
  - Visually-hidden screen-reader campus landmark list synced with the 2D canvas.
  - `prefers-reduced-motion` pathfinding/teleport mode, ARIA live announcements, forced-colors support, and `?` keyboard shortcut help overlay.
  - A* shortest-path LRU route cache (`128` entries) and lazy-loaded secondary workspace panels.
- **Testing & DevSecOps (Wave 3):**
  - Gitleaks secret scanning in `.github/workflows/devsecops.yml`.
  - Contract, fault-injection, and deterministic map snapshot tests in Vitest + Playwright E2E/a11y spec.
- **Governance & Architecture Docs:** `docs/adr/` (4 ADRs), `docs/COST_PROJECTION.md`, `docs/ENTERPRISE_ROADMAP.md`, `CONTRIBUTING.md`, and `CHANGELOG.md`.

### Changed
- Consolidated **AWS Amplify Gen 3 (PostgreSQL 17 + Better Auth)** as the single canonical production backend (`cloudApi.ts` disables legacy API Gateway by default when Gen 3 is configured).
- Reduced Terraform CloudWatch log retention from `365` days to `30` days for data minimization.

## [1.0.0] — 2026-12-28
### Added
- Deployed FloorPulse to **AWS Amplify Gen 3** (`https://floorpulse.amplify.app`) with 6 tables, 18 PostgreSQL 17 RLS policies, 1-Click Judge Mode, and automated Keep-Alive workflow.
