# FloorPulse — Privacy-First Workplace Coordination on AWS Amplify & Serverless

> *"Your employer should know whether the office is safe and energized — they shouldn't need to know where you are every minute to prove it."*

> **Live Production App (AWS Amplify Gen 3 · Postgres 17 RLS · Free Plan):** https://floorpulse.amplify.app  
> **Demo Video (2m 42s):** https://youtu.be/edn9DJOiN4I  
> **AWS Builder Center Project Article:** https://builder.aws.com/project/3O62qonqvgXoN8JzkTAegbxLZui/floorpulse-an-office-map-where-leaving-campus-wipes-your-location-and-blind-sha-256-hashes-match-you-with-co-learners  
> **AWS Agent Toolkit Proof:** [docs/agent-toolkit-proof.md](./docs/agent-toolkit-proof.md)  
> **Live Serverless API Health (`HTTP 200`):** https://uppdda2zj2.execute-api.ap-south-1.amazonaws.com/health  
> **Live Auth & Kernel RLS Enforcement Proofs:** `/safety` & `/workspace` (`HTTP 401`) + 18 PostgreSQL 17 RLS policies ([tests/rls/verify-rls.mjs](./tests/rls/verify-rls.mjs))  
> **License:** [MIT License](./LICENSE) (OSI Approved)  
> **Hackathon Track:** AWS Builder Center — *Amplify Your Ideas* (`#workplace-efficiency`)  
> **Design System & Architecture:** [DESIGN.md](./DESIGN.md) · [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio)

**FloorPulse** answers a hard engineering and ethical question: **can we build a hybrid workplace coordination platform where employees find colleagues, coordinate safe late-shift commutes, and report safety concerns — without turning the office into a surveillance system?**

---

## Workplace Anti-Surveillance Charter (Enforced in Code)

1. **Opt-In Presence, Zero Background GPS:** Browsers cannot read Wi-Fi SSIDs directly, so FloorPulse combines client-side 180m Haversine GPS checks with an explicit employee-controlled office session toggle, `DELETE /presence` server-side wipe, and a **2-hour DynamoDB TTL**.
2. **No Individual Productivity Scoring:** Team Leads view *aggregated* pod wellness indicators only; career mindmap milestones are **employee-controlled** and never used for automated promotion decisions.
3. **Owner + Cognito `EthicsDesk` Group Isolation:** Unauthenticated requests to `/safety` are rejected at the AWS API Gateway edge with **`HTTP 401`**. Employees can read only their own `SAFETY#<sub from JWT>` receipts; only verified members of the Cognito `EthicsDesk` group can triage anonymized `SAFETY_DESK` cases (`reporterIdentity: ANONYMOUS_STRIPPED`).
4. **Zero Sensitive Plaintext in `localStorage`:** Unit-tested `sanitizeStateForLocalStorage()` strips chat plaintext, confidential safety reports, and live ride-share URLs before any browser storage write.
5. **Auditable Access & Rate Limiting:** API Gateway logs every request to CloudWatch (365-day retention) with edge throttling (`25 req/s`, burst `50`) and X-Ray active tracing on Lambda.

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
npm run test             # 49 Vitest unit tests (9 suites: A*, geofence, blind SHA-256 KPI match, group history, Smart Shift, Focus Coach, storage sanitizer, Cognito policy)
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
