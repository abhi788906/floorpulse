# FloorPulse — Privacy-First Corporate Office OS on AWS Amplify

> **Live Production App (AWS Amplify Free Tier):** https://main.dofwsur3zv69d.amplifyapp.com  
> **Hackathon Track:** AWS Builder Center — *Amplify Your Ideas* (`#workplace-efficiency`)  
> **Architecture Diagram:** [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio)

**FloorPulse** transforms hybrid corporate campuses into connected, safe, and energizing workplaces—without surveillance or burnout. Built with React, TypeScript, Tailwind CSS, **Amazon Cognito** (SRP-only Sign-Up, 6-Digit Email Verification & Sign-In), **AWS Amplify Hosting** (zero-key standalone Terraform deployment in `ap-south-1`), and **AWS Amplify Gen 2** (`defineAuth` + `defineData` with owner-scoped privacy).

---

## Quantified Workplace Impact

| Workplace Friction | Before FloorPulse | With FloorPulse |
|---|---|---|
| Finding the right domain owner on campus | 10–20 min hunting across Slack channels | **< 3 seconds** via skill search + cross-floor A\* lift routing |
| Off-campus employee location exposure | Always-on mobile GPS background logging | **0 bytes persisted** (`deskCoords` wiped to `null` outside 180m geofence) |
| Late-shift cab boarding & arrival safety | Unverified rides scattered across apps | **4-digit Cab OTP + HTTPS-only ride monitor + 1-click Home Check-In** |
| Sensitive workplace safety reporting | Identity-coupled forms with peer visibility | **Anonymous by default** (`FP-SAFE-XXXX`) + `allow.owner()` isolation |
| Monthly idle AWS cloud infrastructure cost | Always-on EC2/NAT/RDS stack | **`$0.00/month`** (Amplify Free Tier + Cognito 50k MAU Free Tier) |

---

## Core Product Modules

1. **Multi-Floor Interactive Corporate Campus Map & A\* Pathfinding** (`src/components/OfficeMapCanvas.tsx`, `src/engine/pathfinding.ts`, `src/data/officeFloorplan.ts`)
   - Playable **3-floor campus** (`Floor 1 · Lobby & Security`, `Floor 4 · Engineering & Ops`, `Floor 5 · Executive & Wellness`) connected by an interactive **`LIFT F1-F5`** East Elevator Core.
   - Smooth step-by-step animated walking (`135ms/tile`), **WASD / Arrow-key keyboard movement** with wall collision, cross-floor auto-walk via the lift, live self-status aura bar, and map-pinned Culture Beacons.
   - Search colleagues by skill (`IAM`, `React`, `Payroll`, `Sweets`, `Carpool`), compute a live **A\* Manhattan-heuristic shortest path** with distance (`m`) and ETA (`s`), and automatically respect `Deep Focus` with async-only pings.

2. **Hard Privacy-First Office Wi-Fi & 180m GPS Geofence Auto-Wipe** (`src/engine/geofence.ts`, `src/components/PrivacyGeofenceBar.tsx`)
   - Haversine 180m campus perimeter verification + browser Geolocation check.
   - **Hard Privacy Invariant (Unit-Tested):** Leaving office Wi-Fi or stepping outside the 180m campus perimeter immediately halts monitoring and wipes `deskCoords` to `null`—even across browser reloads or tampered local storage.

3. **Real Amazon Cognito Authentication + Zero-Signup Guest Sandbox** (`terraform/cognito.tf`, `src/services/cognitoAuth.ts`, `src/components/AuthAccountModal.tsx`)
   - Live **Amazon Cognito User Pool** + **SRP-only SPA App Client** (`ALLOW_USER_SRP_AUTH`, `prevent_user_existence_errors = "ENABLED"`, `enable_token_revocation = true`, strong 8+ char password policy).
   - Full **Sign Up → 6-Digit Email Verification → Sign In → Sign Out** flow via `aws-amplify/auth`, paired with a 1-click **Guest Sandbox** so reviewers can explore immediately.

4. **WhatsApp-Style Web Crypto `AES-256-GCM` E2EE Team Chat & Jira Sprint Hub** (`src/engine/chatCrypto.ts`, `src/components/TeamChatPanel.tsx`, `src/components/JiraIntegrationsHub.tsx`)
   - Directional message bubbles, blue `✓✓` read receipts, quote-reply, live DM typing indicator, strict **1-emoji-per-user-per-message** reactions, GIFs, and real Web Crypto `AES-256-GCM` payload encryption.
   - Integrated **Jira Sprint Ticket Monitor** and day-to-day app integration hub (Slack, Microsoft Teams, Jira, Calendar) + global **`⌘K` Quick Jump** command palette.

5. **Safe Commute Home & Verified Office Carpool Corridors** (`src/components/SafeCommuteDrawer.tsx`, `src/components/CarpoolBoard.tsx`)
   - Assigned company cab verification with **4-digit Boarding OTP**, 4-checkpoint live route stepper, persistent Trusted Emergency Contact vault, Safe-Arrival Commute History Log, and **strict `https://`-only** Uber/Ola/Rapido link validation (blocks `javascript:` / `http:` XSS).
   - 1-click **`I've Reached Home Safely`** check-in (wipes active tracking URL), **1-Click Safety SOS**, and verified colleague carpool seat reservations.

6. **Interactive Promotion Mindmap, Team Quests, Anti-Burnout Guard & Multi-Persona RBAC** (`src/components/PromotionMindmap.tsx`, `src/components/TeamQuestsPanel.tsx`, `src/components/SafetyShieldModal.tsx`)
   - 4-branch interactive SVG career mindmap (`Architecture`, `DevSecOps`, `Mentorship`, `Efficiency`) with live weighted promotion readiness % and manager KPI assignment.
   - **Multi-Persona RBAC (`Employee` · `Team Lead` · `Ethics & Safety Desk`):** Team Leads publish quests and view *aggregated* pod wellness (zero individual surveillance); peer kudos enforce strict **1-kudos-per-user** guards; Ethics Desk transitions anonymized `FP-SAFE-XXXX` cases through `RECEIVED → INVESTIGATING → RESOLVED`.

7. **Live Interactive AWS Amplify Architecture & Security Drill Console** (`src/components/LiveAmplifyArchitecture.tsx`)
   - Clickable 6-node serverless architecture inspector with live drills (**`Drill: Off-Campus Wipe`** and **`Drill: Unauthorized Read`**) proving privacy and `allow.owner()` isolation in real time.

---

## Demonstrable Data-Privacy Matrix

| Data Field | Collected When | Storage / Protection | Auto-Wiped / Isolated When |
|---|---|---|---|
| `deskCoords` (Floor tile X/Y) | Inside 180m campus + Office Wi-Fi | Ephemeral client state | **Instantly wiped to `null`** on leaving campus/Wi-Fi or reload |
| Live Uber/Ola tracking URL | Employee opts in during evening commute | Owner-scoped (`allow.owner()`) + `https://` validated | **Instantly wiped** on clicking `I've Reached Home Safely` |
| Team Chat messages | User sends DM or pod message | Browser-native Web Crypto `AES-256-GCM` | Client-side ciphertext only |
| Safety & Harassment reports | Employee submits Safety Shield report | Anonymous by default (`FP-SAFE-XXXX`) + `allow.owner()` | Reporter identity stripped before logging; never readable by peers/managers |
| Auth credentials | User signs up / signs in | Amazon Cognito SRP (`ALLOW_USER_SRP_AUTH`) | Password never sent in plaintext; token revocation enabled |

---

## AWS Amplify & Zero-Key DevSecOps Architecture

Open [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio) in [diagrams.net](https://app.diagrams.net/) or draw.io Desktop.

- **AWS Amplify Hosting (`terraform/main.tf`):** Standalone `aws_amplify_app` + `aws_amplify_branch` in `ap-south-1` with strict edge security headers (`Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) and `object-src 'none'` CSP.
- **Amazon Cognito (`terraform/cognito.tf`):** Managed User Pool + SRP-only public SPA client provisioned via Terraform and injected at build time (`VITE_COGNITO_USER_POOL_ID`, `VITE_COGNITO_USER_POOL_CLIENT_ID`).
- **AWS Amplify Gen 2 (`amplify/`):** `amplify/auth/resource.ts` + `amplify/data/resource.ts` defining owner-scoped isolation on `SafetyReport` and `CommuteTrip`.
- **Zero GitHub Deploy Keys / Zero Webhooks:** Local DevSecOps pipeline (`scripts/devsecops_deploy.sh`) runs all tests & security gates, applies Terraform, builds the Cognito-wired production bundle, uploads `dist.zip` directly via `aws amplify create-deployment` + `start-deployment`, and verifies live `HTTP/2 200` + edge security headers.
- **Pre- & Post-Merge GitHub Actions CI (`.github/workflows/devsecops.yml`):** Enforces **Checkov** (Terraform IaC), **Semgrep** (SAST & OWASP), **Trivy** (vulnerabilities, IaC & secrets), **Vitest** (`36/36` unit tests + `npm audit --omit=dev --audit-level=high`), and edge header/Terraform validation on every PR and push to `main`.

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
npm run test             # Run 36 Vitest unit tests (A*, Haversine geofence, E2EE chat, RBAC, Cognito policy)
npm run build            # TypeScript strict check + Vite code-split production build
npm run gate             # 10-check static security & privacy gate
npm run dev              # Local dev server (http://127.0.0.1:4174)
npm run deploy:devsecops # Pre-Gate -> Terraform Apply (Amplify + Cognito) -> Zip Upload -> Post-Deploy Audit
```

---

## Monthly Idle Cost Breakdown

- **AWS Amplify Hosting (Free Tier):** `$0.00/mo`
- **Amazon Cognito (Free Tier — 50,000 MAUs free):** `$0.00/mo`
- **Amplify Gen 2 Serverless Schema & GitHub Actions CI:** `$0.00/mo`
