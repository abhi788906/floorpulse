# FloorPulse — Privacy-First Workplace Coordination on AWS Amplify Gen 3

> *"Your employer should know whether the office is safe and energized — they shouldn't need to know where you are every minute to prove it."*

> **Live Production App (AWS Amplify Gen 3 · Postgres 17 RLS · Basic Free Plan `$0.00/mo`):** https://floorpulse.amplify.app  
> **Demo Video:** https://youtu.be/edn9DJOiN4I  
> **AWS Builder Center Project Article:** https://builder.aws.com/project/3O62qonqvgXoN8JzkTAegbxLZui/floorpulse-an-office-map-where-leaving-campus-wipes-your-location-and-blind-sha-256-hashes-match-you-with-co-learners  
> **PostgreSQL 17 Kernel RLS Migrations & Verification:** [migrations/](./migrations) · [tests/rls/verify-rls.mjs](./tests/rls/verify-rls.mjs) (20+ RLS policies, zero `anon` PII grants)  
> **AWS Agent Toolkit Proof:** [docs/agent-toolkit-proof.md](./docs/agent-toolkit-proof.md)  
> **Architecture Decisions, Costs & Roadmap:** [ADRs](./docs/adr) · [Cost Projections (Free → 2,000 Users)](./docs/COST_PROJECTION.md) · [Enterprise Roadmap](./docs/ENTERPRISE_ROADMAP.md) · [Design System](./DESIGN.md) · [Diagram](./docs/floorpulse-amplify-architecture.drawio) · [Changelog](./CHANGELOG.md)  
> **License:** [MIT License](./LICENSE) (OSI Approved) · **Hackathon Track:** *Amplify Your Ideas* (`#workplace-efficiency`)

## 60-Second Judge Executive Summary
- **One Core Problem:** Hybrid employees waste time hunting for teammates and study peers across floors, while employers increasingly reach for invasive tracking tools.
- **One Core Architectural Proof:** **AWS Amplify Gen 3 (Managed Aurora PostgreSQL 17 + Better Auth)** enforces privacy inside the database kernel itself — leaving campus nulls `desk_x`/`desk_y` and returns a cryptographic SHA-256 wipe receipt, blind **PBKDF2-SHA256** digests match co-learners only on mutual double opt-in, and study-pod history cutoffs are enforced in PostgreSQL RLS.
- **Verify Live in 10 Seconds:** Open **https://floorpulse.amplify.app** → click **Sign In** → **1-Click Judge Mode** → open **AWS Architecture** → run **Live PostgreSQL 17 RLS Drills**.

**FloorPulse** answers a hard engineering and ethical question: **can we build a hybrid workplace coordination platform where employees find colleagues, coordinate safe late-shift commutes, and report safety concerns — without turning the office into a surveillance system?**

---

## Workplace Anti-Surveillance Charter (Enforced in PostgreSQL 17 Kernel + Code)

1. **Opt-In Presence, Zero Background GPS:** Browsers cannot read Wi-Fi SSIDs directly, so FloorPulse pairs a transparent **client-side 180m Haversine privacy trigger** with server-enforced PostgreSQL 17 `CHECK (in_campus = true OR (desk_x IS NULL AND desk_y IS NULL))`, configurable TTL (`30–480m`), and `public.wipe_my_presence()` returning a SHA-256 wipe receipt.
2. **Dictionary-Resistant Blind Co-Learner Matching:** Learning goals are hashed client-side with **Web Crypto PBKDF2-HMAC-SHA256 (100,000 iterations)** and a quarterly-rotating epoch salt (`v2`). `public.blind_kpi_hashes` enforces strict owner-only RLS; peers are revealed only via `public.find_mutual_colearners()` when **both** users opt in.
3. **Safety Vault Audit & Jurisdiction Awareness:** `public.safety_reports` isolates reads to `owner_id = auth.uid()` and verified `ethics_desk_reviewers`, logs every reviewer action to append-only `public.safety_audit_log`, documents a 90-day post-resolution retention policy, and provides India (PoSH Act), US (EEOC), and EU/UK (GDPR) guidance.
4. **Zero Sensitive Plaintext in `localStorage`:** Unit-tested `sanitizeStateForLocalStorage()` strips chat plaintext, confidential safety reports, and live ride-share URLs before any browser storage write.
5. **Single Canonical Backend & DevSecOps Gate:** AWS Amplify Gen 3 is the single production source of truth ([ADR-0001](./docs/adr/0001-amplify-gen3-single-source-of-truth.md)), verified by Vitest, TypeScript, Checkov, Semgrep, Trivy, Gitleaks, and Terraform Validate in CI.

---

## Canonical Production Architecture (Single Source of Truth)

FloorPulse runs on **AWS Amplify Gen 3 (`us-east-1`)** as its sole canonical production backend ([ADR-0001](./docs/adr/0001-amplify-gen3-single-source-of-truth.md)). The table below explicitly distinguishes live AWS production controls, browser-side safeguards, sandbox previews, and roadmap items:

| Layer | Boundary | Implementation |
|---|---|---|
| **Web Hosting, HTTPS & Edge WAF** | **Live on AWS (Gen 3)** | `https://floorpulse.amplify.app` (`amplify.jsonc`) with AWS Managed WAF, strict `object-src 'none'` CSP whitelisting `*.amplify.app` / `*.backend.amplify.app`, and `0` GitHub deploy keys. |
| **Authentication & Sessions** | **Live on AWS (Gen 3)** | AWS Amplify Gen 3 **Better Auth** (`emailAndPassword`), 1-Click Judge Demo accounts (`Arjun` & `Priya`), and automatic session hydration. |
| **Database & Kernel Privacy** | **Live on AWS (Gen 3)** | Managed **Aurora PostgreSQL 17 Serverless** (`maxBackendCapacityUnits: 1`, Basic Free Plan) with **20+ Row-Level Security (RLS) policies**, `CHECK (in_campus = true OR (desk_x IS NULL AND desk_y IS NULL))`, `wipe_my_presence()` cryptographic receipt RPC, `find_mutual_colearners()` double opt-in RPC, and append-only `safety_audit_log`. |
| **Geofence & Blind Hashing** | **Browser Safeguard + DB Enforcement** | 180m Haversine GPS trigger (explicitly a client-side UX safeguard, not a security boundary — server-side Postgres RLS TTL enforces expiry, [ADR-0002](./docs/adr/0002-client-geofence-vs-server-rls.md)) + Web Crypto **PBKDF2-HMAC-SHA256** (100k iterations, quarterly epoch salt, [ADR-0003](./docs/adr/0003-pbkdf2-blind-kpi-matchmaking.md)). |
| **Chat Payload Encryption** | **Browser Per-Session** | Web Crypto `AES-256-GCM` per-session payload encryption (`0` plaintext stored in `localStorage`). Multi-device ECDH key distribution is a documented roadmap item ([ENTERPRISE_ROADMAP.md](./docs/ENTERPRISE_ROADMAP.md)). |
| **Directory & App Connectors** | **Sandbox / Simulated Demo** | Pre-populated sample campus directory and clearly labeled **`SIMULATED DEMO`** Slack, Teams, and Jira connectors so reviewers can explore workflows immediately. |
| **Optional Enterprise IaC** | **Reference Template** | `terraform/` provides an optional VPC/API Gateway reference template validated by Checkov & `terraform validate` in CI (disabled at runtime when Amplify Gen 3 is configured). |

---

## Exact Privacy & Anonymity Boundaries

| Data / Workflow | Colleagues & Floor Managers | EthicsDesk Reviewers | Platform Auth / DB |
|---|---|---|---|
| **Off-Campus Presence** | `0` rows returned (Postgres RLS + `desk_x/y = NULL`) | `0` rows returned | Auto-wiped via `wipe_my_presence()` + SHA-256 receipt + configurable TTL (`30–480m`) |
| **Private Learning Goals** | `0` rows on direct query; mutual reveal **only** when both opt in | `0` rows returned | Stored only as versioned PBKDF2-HMAC-SHA256 digests (`v2`) |
| **Safety Shield Reports** | `0` rows returned (anonymous to colleagues & managers) | Pseudonymous triage; every read/update logged in `safety_audit_log`; 90-day post-resolution purge | Authenticated Better Auth session prevents spam & enforces `owner_id` RLS ([ADR-0004](./docs/adr/0004-safety-vault-audit-and-anonymity.md)) |
| **Focus & Career Mindmap** | `0` individual visibility (employee-owned; Markdown export is user-initiated) | No access | Never used for automated promotion, ranking, or appraisal |

---

## Core Experience (Focused on Privacy-First Workplace Coordination)

1. **Interactive 3-Floor Campus Map (`OfficeMapCanvas.tsx`, `pathfinding.ts`):** Floors 1, 4 & 5 connected by an interactive elevator core, WASD/Arrow-key + click-to-walk cached A\* routing, screen-reader landmark parity, `prefers-reduced-motion` support, and **`Quiet Break`** (`QUIET_RECHARGE`) aura that blocks walk-over nudges.
2. **Zero-Disclosure Blind Co-Learner Matching (`kpiMatcher.ts`, `QuickMapChatDrawer.tsx`):** Derives PBKDF2-SHA256 digests client-side; reveals glowing `CO-LEARN` halos only on mutual double opt-in via PostgreSQL 17 `find_mutual_colearners()`.
3. **Opt-In Presence, Cryptographic Wipe Receipt & Smart Shift (`PrivacyGeofenceBar.tsx`, `attendanceSession.ts`):** Configurable TTL (`60m / 120m / 240m`), 1-click **Leave Office (Auto-Wipe)** invoking `public.wipe_my_presence()` for a copyable `WIPE-...` SHA-256 receipt, and midnight auto-reconcile using exact campus exit time.
4. **Client-Encrypted Study Pods & Inviter-Controlled History (`TeamChatPanel.tsx`):** `AES-256-GCM · Session Key` payloads, PostgreSQL RLS-enforced inviter history cutoffs (`From now only`, `Last 24h`, `All history`), and 1-click **Forget** hard-delete (`pod_messages_delete_own`).
5. **Voluntary Safe Commute, Employee-Owned Career Mindmap & Safety Shield (`SafeCommuteDrawer.tsx`, `PromotionMindmap.tsx`, `SafetyShieldModal.tsx`):** Opt-in journey check-in, self-tracked SVG milestones with `.md` export, jurisdiction-aware safety triage (India PoSH / US EEOC / EU GDPR), and live **PostgreSQL 17 RLS Drills** (`LiveAmplifyArchitecture.tsx`).

---

## AWS Agent Toolkit (`aws-amplify` Skill)

Built with the official `aws-amplify` skill installed via the AWS Agent Toolkit ([docs/agent-toolkit-proof.md](./docs/agent-toolkit-proof.md)):

```bash
aws agent-toolkit --region us-east-1 search-skills --search-query amplify
aws agent-toolkit --region us-east-1 add-skill --skill-name aws-amplify
```

---

## Local Development, Verification & Deploy

```bash
npm ci
npm run test                        # 71 Vitest unit, contract & fault-injection tests (13 suites)
npm run build                       # TypeScript strict check + Vite code-split build
node scripts/check_bundle_budget.mjs # Enforces <= 250 KB gzipped main entry chunk (currently 57.6 KB)
npm run gate                        # 10-check static security & privacy gate
npm run dev                         # Local dev server (http://127.0.0.1:4174)
aws amplifygen3 deploy -e production --region us-east-1
```

---

## Pre- & Post-Merge DevSecOps & E2E CI (7/7 Green · Protected `main` Branch)

Branch protection on `main` blocks direct pushes, force-pushes, and branch deletion (`enforce_admins: true`). Every PR runs `.github/workflows/devsecops.yml` and `.github/workflows/e2e-a11y.yml`:
1. **Vitest (`71/71` across 13 suites) + TypeScript Build + Bundle Budget (`57.6 KB` gzipped) + DevSecOps Gate (`10/10`) + `npm audit --omit=dev --audit-level=high` (`0` vulnerabilities)**
2. **Playwright Real-Browser E2E + `@axe-core/playwright` WCAG 2.1 AA** (`tests/e2e/run-e2e.mjs` — verifies persona sign-in closes modal, off-campus wipe stores `0` desk coord bytes in `localStorage`, and `0` critical a11y violations)
3. **Checkov** (Terraform IaC audit)
4. **Semgrep** (TypeScript, React & OWASP SAST)
5. **Trivy** (Vulnerabilities, IaC & Secrets)
6. **Gitleaks** (Git history & secret scanning)
7. **Edge Security Headers & `terraform validate`**
- Plus **11/11 Live PostgreSQL 17 Kernel RLS Proofs** verified against production via `tests/rls/verify-rls.mjs` (including Proof #8 blocking the 1970 pod self-join exploit and Proof #11 verifying private `WHISPER`/`DM` isolation on `campus_live_messages`).

---

## Transparent Cost Profile (Free Tier → Enterprise Scale)

- **Pilot / Hackathon (≤ 50 users, AWS Amplify Gen 3 Basic Free Plan, `maxBackendCapacityUnits: 1`):** **`$0.00/mo`** (AWS auto-pauses the backend instead of billing surprise overages if monthly free limits are reached; `.github/workflows/amplify-keepalive.yml` keeps the demo warm during judging).
- **Mid-Scale & Enterprise Projections:** See [docs/COST_PROJECTION.md](./docs/COST_PROJECTION.md) (`~$68–$125/mo` for 500 users · `~$230–$405/mo` for 2,000 users).
