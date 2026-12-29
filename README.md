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

## Live AWS Serverless Architecture vs. Guest Sandbox

| Layer | Status | Implementation |
|---|---|---|
| **Web Hosting & Edge Security** | **Live on AWS** | Standalone Terraform `aws_amplify_app` (`dofwsur3zv69d`, `ap-south-1`) with HSTS, `X-Frame-Options: DENY`, strict `object-src 'none'` CSP, and **0 GitHub deploy keys**. |
| **Authentication & RBAC** | **Live on AWS** | Amazon Cognito User Pool (`ap-south-1_U4ucPSeHH`), SRP-only SPA client (`ALLOW_USER_SRP_AUTH`, `prevent_user_existence_errors = ENABLED`), 6-digit email verification, and `EthicsDesk` RBAC group. |
| **Serverless API & Auth Edge** | **Live on AWS** | Amazon API Gateway HTTP API (`uppdda2zj2.execute-api.ap-south-1.amazonaws.com`) with native Cognito JWT Authorizer + zero-dependency Node.js 20 Lambda (`backend/lambda/index.mjs`). |
| **Serverless Persistence** | **Live on AWS** | Amazon DynamoDB On-Demand (`floorpulse-prod-workspace`, `PAY_PER_REQUEST`, SSE encrypted, PITR enabled, automatic TTL expiry on beacons/presence/commute). |
| **Client-Side Payload Encryption** | **Live in Browser** | Web Crypto `AES-256-GCM` per-session payload encryption (server `POST /chat` accepts `iv` + `ciphertext` only; multi-device key exchange is a roadmap item). |
| **Directory & App Connectors** | **Sandbox Preview** | Pre-populated sample campus directory and clearly labeled **Demo Connectors** for Slack, Microsoft Teams, Jira, and GitHub so reviewers can test flows immediately. |

---

## Core Modules

1. **Minimalist Product Homepage (`HomeLandingPage.tsx`):** Clean single-focus entry with prominent **Open 3-Floor Map** and **Sign In with Cognito** CTAs, `0 Bytes / HTTP 401 / $0/mo` proof strip, and 4-tile quick jump.
2. **Playable 3-Floor Campus, 17 Interactive Rooms & Strategy 1:1 (`OfficeMapCanvas.tsx`, `pathfinding.ts`):** Floors 1, 4 & 5 connected by an interactive `LIFT F1-F5` core, WASD/Arrow-key and click-to-walk A\* animation, contextual in-game portals for every room (Career Lounge → KPI Mindmap, Strategy Room → live Manager 1:1 moving Meera onto F5, Wellness Room → Quiet Recharge, Townhall → Event Beacon, Safe Cab Bay → Commute), and **`Quiet Break (No Chat)`** (`QUIET_RECHARGE`) aura that blocks walk-over nudges.
3. **Zero-Disclosure Blind KPI Matchmaking (`kpiMatcher.ts`, `QuickMapChatDrawer.tsx`):** Hashes private learning goals client-side with Web Crypto `SHA-256`; enforces strict double opt-in before revealing glowing `CO-LEARN` halos on the map, with 1-click floating chatbox and Study Pod group join.
4. **Opt-In Smart Shift & Geofence Auto-Wipe (`attendanceSession.ts`, `geofence.ts`, `SmartShiftBanner.tsx`):** Auto check-in on campus entry, employee-controlled punch-out, midnight auto-reconcile using exact `lastCampusExitIso` (zero off-campus coordinates stored), and `DELETE /presence` DynamoDB wipe receipt.
5. **Client-Encrypted Chat, Inviter-Controlled Group History & Demo Connectors (`TeamChatPanel.tsx`, `JiraIntegrationsHub.tsx`):** Browser-native Web Crypto `AES-256-GCM` payloads (zero plaintext in `localStorage`), Busy/Quiet chat banners, inviter-controlled group history visibility (`From now only`, `Last 24h`, `All history`, `Custom date/time` + live `Preview as <Invitee>`), and clearly labeled `demo://` Slack/Teams/Jira connectors.
6. **Privacy-First Focus Coach, Self-Tracked Career Mindmap & Safety Shield (`FocusCoachPanel.tsx`, `PromotionMindmap.tsx`, `SafetyShieldModal.tsx`, `LiveAmplifyArchitecture.tsx`):** Employee-owned 25m/45m/60m Focus Sessions + Distraction Shield (zero keystrokes/screenshots, 1-click Export/Wipe), self-tracked SVG career milestones, anonymous-by-default `FP-SAFE-XXXX` safety reporting (`Cognito JWT` + `EthicsDesk` group), and live **`GET /safety -> HTTP 401`** drills.

---

## AWS Agent Toolkit (`aws-amplify` Skill)

Built with the official `aws-amplify` skill installed via the AWS Agent Toolkit:

```bash
aws agent-toolkit --region us-east-1 search-skills --search-query amplify
aws agent-toolkit --region us-east-1 add-skill --skill-name aws-amplify
```

---

## Local Development, Testing & Zero-Key Deploy

```bash
npm ci
npm run test             # 53 Vitest unit, contract & fault-injection tests (10 suites)
npm run build            # TypeScript strict check + Vite code-split production build
npm run gate             # 10-check static security & privacy gate
npm run dev              # Local dev server (http://127.0.0.1:4174)
npm run deploy:devsecops # Pre-Gate -> Terraform Apply -> Amplify Zip Upload -> Live /health (200), /safety (401) & /workspace (401) Audit
```

---

## Pre- & Post-Merge DevSecOps CI (5/5 Green · Protected `main` Branch)

Branch protection on `main` blocks direct pushes, force-pushes, and branch deletion (`enforce_admins: true`). Every PR runs `.github/workflows/devsecops.yml`:
1. **Checkov** (Terraform IaC audit)
2. **Semgrep** (TypeScript, React & OWASP SAST)
3. **Trivy** (Vulnerabilities, IaC & Secrets)
4. **Edge Security Headers & `terraform validate`**
5. **Vitest (`49/49`) + `tsc && vite build` + `devsecops_gate.sh` + `npm audit --omit=dev --audit-level=high` (`0` vulnerabilities)**

---

## Free Tier Cost Profile (Within AWS Free Tier Limits)

- **AWS Amplify Hosting + Amazon Cognito (50k MAU) + API Gateway HTTP API (1M calls) + Lambda (1M reqs) + DynamoDB On-Demand (`PAY_PER_REQUEST`, 25 GB):** `$0.00/mo` idle within AWS Free Tier limits.
