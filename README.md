# FloorPulse — Privacy-First Workplace Coordination on AWS Amplify & Serverless

> *"Your employer should know whether the office is safe and energized — they shouldn't need to know where you are every minute to prove it."*

> **Live Production App (AWS Amplify Free Tier):** https://main.dofwsur3zv69d.amplifyapp.com  
> **Live Serverless API Health:** https://uppdda2zj2.execute-api.ap-south-1.amazonaws.com/health  
> **Live Auth Enforcement Proof (returns `HTTP 401`):** https://uppdda2zj2.execute-api.ap-south-1.amazonaws.com/safety  
> **Hackathon Track:** AWS Builder Center — *Amplify Your Ideas* (`#workplace-efficiency`)  
> **Architecture Diagram:** [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio)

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

1. **Product Homepage (`HomeLandingPage.tsx`):** Introduces FloorPulse's privacy charter, live `ap-south-1` status, prominent **Sign Up / Sign In (Cognito)** vs. **Explore 3-Floor Office Map** CTAs, and transparent Live AWS vs. Sandbox breakdown.
2. **Playable 3-Floor Campus Map & Cross-Floor A\* Lift Routing (`OfficeMapCanvas.tsx`, `pathfinding.ts`):** Floors 1, 4 & 5 connected by an interactive `LIFT F1-F5` core, WASD/Arrow-key and click-to-walk animation, skill search, and `Deep Focus` async-only protection.
3. **Opt-In Geofence Auto-Wipe (`geofence.ts`, `PrivacyGeofenceBar.tsx`):** Haversine 180m perimeter check + `DELETE /presence` DynamoDB wipe receipt + 1-click `Invite Team` share link.
4. **Safe Commute Home & Carpool Corridors (`SafeCommuteDrawer.tsx`, `CarpoolBoard.tsx`):** 4-digit cab boarding OTP, strict `https://`-only ride share URL validation (client + Lambda), 1-click `I've Reached Home Safely` (`DELETE /commute`), and colleague carpools.
5. **Encrypted Chat, Jira Monitor & Self-Tracked KPI Mindmap (`TeamChatPanel.tsx`, `JiraIntegrationsHub.tsx`, `PromotionMindmap.tsx`):** Client-side `AES-256-GCM` chat payloads, clearly labeled `[Sandbox Demo Reply]` in guest mode, Demo Connectors, self-tracked SVG career milestones, and Workload Wellness Indicators.
6. **Confidential Safety Shield & Live AWS Architecture Drills (`SafetyShieldModal.tsx`, `LiveAmplifyArchitecture.tsx`):** Anonymous-by-default `FP-SAFE-XXXX` reporting backed by Cognito JWT + `EthicsDesk` group isolation, plus live in-app **`Drill: Off-Campus Wipe`** and real **`GET /safety -> HTTP 401`** probes.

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
npm run test             # 38 Vitest unit tests (A*, geofence, storage privacy sanitizer, RBAC, Cognito policy)
npm run build            # TypeScript strict check + Vite code-split production build
npm run gate             # 10-check static security & privacy gate
npm run dev              # Local dev server (http://127.0.0.1:4174)
npm run deploy:devsecops # Pre-Gate -> Terraform Apply -> Amplify Zip Upload -> Live /health & /safety 401 Audit
```

---

## Pre- & Post-Merge DevSecOps CI (5/5 Green)

Every PR and push to `main` runs `.github/workflows/devsecops.yml`:
1. **Checkov** (Terraform IaC audit)
2. **Semgrep** (TypeScript, React & OWASP SAST)
3. **Trivy** (Vulnerabilities, IaC & Secrets)
4. **Edge Security Headers & `terraform validate`**
5. **Vitest (`38/38`) + `tsc && vite build` + `devsecops_gate.sh` + `npm audit --omit=dev --audit-level=high` (`0` vulnerabilities)**

---

## Free Tier Cost Profile (Within AWS Free Tier Limits)

- **AWS Amplify Hosting + Amazon Cognito (50k MAU) + API Gateway HTTP API (1M calls) + Lambda (1M reqs) + DynamoDB On-Demand (`PAY_PER_REQUEST`, 25 GB):** `$0.00/mo` idle within AWS Free Tier limits.
