# FloorPulse — Privacy-First Corporate Office OS on AWS Amplify

> **Live Production App (AWS Amplify Free Tier):** https://main.dofwsur3zv69d.amplifyapp.com  
> **Hackathon Track:** AWS Builder Center — *Amplify Your Ideas* (`#workplace-efficiency`)  
> **Architecture Diagram:** [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio)

**FloorPulse** transforms hybrid corporate offices into connected, safe, and energizing workspaces—without surveillance or burnout. Built with React, TypeScript, Tailwind CSS, **AWS Amplify Hosting** (provisioned via Terraform), and **AWS Amplify Gen 2** (`defineAuth` + `defineData` with owner-scoped privacy).

---

## Core Modules

1. **Interactive 20×14 Top-Down Office Map & A\* Pathfinding** (`src/components/OfficeMapCanvas.tsx`, `src/engine/pathfinding.ts`)
   - Playable architectural floorplan (Cloud Sec Pod, Glass War Room, Pantry Treats, Coffee Gupshup Lounge, Product & UX Studio, Reception & Safe Cab Bay).
   - Search colleagues by skill (`IAM`, `React`, `Payroll`, `Sweets`, `Carpool`), click any colleague to compute a live **A\* Manhattan-heuristic shortest path** around walls & glass partitions with distance (`m`) and walking ETA (`s`), or click any open floor tile to move your position.
   - Respects `Deep Focus` status by automatically switching to async-only pings.

2. **Hard Privacy-First Office Wi-Fi & GPS Geofence Auto-Disconnect** (`src/engine/geofence.ts`, `src/components/PrivacyGeofenceBar.tsx`)
   - Haversine 180m campus perimeter check + browser Geolocation verification.
   - **Privacy Invariant:** Leaving office Wi-Fi or stepping outside campus immediately stops monitoring and wipes `deskCoords` to `null`. Zero off-campus tracking.

3. **Live Floor Culture Beacons** (`src/components/CultureBeaconModal.tsx`)
   - Broadcast Coffee/Chai Gupshup breaks, Pantry Sweets/Delicacies shares, and Office Events with live `Join (+1)` RSVP counters.

4. **Safe Commute Home & Verified Office Carpool Hub** (`src/components/SafeCommuteDrawer.tsx`, `src/components/CarpoolBoard.tsx`)
   - Assigned company cab verification (driver name, plate, pickup bay, 24×7 security marshal desk).
   - Monitor personal Uber / Ola / Rapido rides via strictly validated **`https://`** live share URLs (blocks `javascript:` and `http:` links).
   - 1-click **`I've Reached Home Safely`** check-in (wipes live tracking URL) + **1-Click Safety SOS** + verified colleague carpool seat reservations.

5. **Interactive Promotion Mindmap, Team Quests & Anti-Burnout Guard** (`src/components/PromotionMindmap.tsx`, `src/components/TeamQuestsPanel.tsx`)
   - 4-branch interactive SVG growth tree (`Architecture`, `DevSecOps`, `Mentorship`, `Efficiency`) with live weighted promotion readiness % and manager KPI assignment.
   - Shared team quests with peer kudos + real-time **Anti-Burnout Workload Guard** (`HEALTHY`, `WATCH`, `PROTECT_REST`).

6. **Confidential Workplace Safety & Harassment Shield** (`src/components/SafetyShieldModal.tsx`)
   - **Anonymous by default** (strips reporter identity before logging), generates confidential `FP-SAFE-XXXX` receipts, and enforces `allow.owner()` isolation in `amplify/data/resource.ts`.

---

## AWS Amplify & Zero-Key DevSecOps Architecture

Open [docs/floorpulse-amplify-architecture.drawio](./docs/floorpulse-amplify-architecture.drawio) in [diagrams.net](https://app.diagrams.net/) or draw.io Desktop.

- **AWS Amplify Hosting (`terraform/main.tf`):** Standalone `aws_amplify_app` + `aws_amplify_branch` in `ap-south-1` with strict edge headers (`Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) and `object-src 'none'` CSP.
- **AWS Amplify Gen 2 (`amplify/`):** Amazon Cognito (`amplify/auth/resource.ts`) + AWS AppSync & DynamoDB (`amplify/data/resource.ts`) with strict `allow.owner()` isolation on `SafetyReport` and `CommuteTrip`.
- **Zero GitHub Deploy Keys / Zero Webhooks:** Local DevSecOps pipeline (`scripts/devsecops_deploy.sh`) builds, runs all unit tests & security scanners, packages `dist/`, and uploads directly via `aws amplify create-deployment` + `start-deployment`, followed by a live `HTTP/2 200` + edge security header audit.
- **Pre- & Post-Merge GitHub Actions CI (`.github/workflows/devsecops.yml`):** Enforces **Checkov** (Terraform IaC), **Semgrep** (SAST & OWASP), **Trivy** (vulnerabilities, IaC & secrets), **Vitest** (20/20 unit tests), and edge header checks on every PR and push to `main`.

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
npm run test            # Run 20 Vitest unit tests (A*, Haversine geofence, URL security, safety shield)
npm run build           # TypeScript strict check + Vite production build
npm run gate            # 10-check static security & privacy gate
npm run dev             # Local dev server
npm run deploy:devsecops # Full Pre-Gate -> Terraform Apply -> Amplify Zip Upload -> Post-Deploy Audit
```

---

## Idle Cost Breakdown

- **AWS Amplify Hosting (Free Tier):** `$0.00/mo`
- **Amplify Gen 2 Serverless (Cognito + AppSync + DynamoDB Free Tier):** `$0.00/mo`
- **GitHub Actions CI & Terraform Local State:** `$0.00/mo`
