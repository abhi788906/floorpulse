# FloorPulse — Privacy-First Corporate Office OS

**FloorPulse** turns hybrid corporate offices into a connected, safe, and energizing workplace — combining an interactive top-down office map with auto-disconnect Wi-Fi/GPS geofencing, safe commute & carpool monitoring, visual KPI & promotion mindmaps, office culture beacons, and a confidential workplace safety shield.

Built on **AWS Amplify Gen 2** + **Terraform** for the **AWS Builder Center "Amplify Your Ideas" Hackathon** (`#workplace-efficiency`).

---

## Core Capabilities

- **Interactive Top-Down Corporate Map & A\* Pathfinding:** Find colleagues by skill or topic and follow shortest-path routes across the office floorplan while respecting *Deep Focus* shields.
- **Privacy-First Office Wi-Fi & GPS Geofence:** Opt-in floor presence activates only inside the office geofence and immediately disconnects and wipes ephemeral coordinates the instant you leave campus.
- **Safe Commute Home & Carpool Hub:** Monitor assigned company cabs (driver details, vehicle plate, ETA) or external ride-share links (Uber/Ola/Rapido), confirm safe arrival home, trigger 1-click SOS, or match office carpools by route corridor.
- **KPI Quests & Promotion Mindmap:** Visual career growth mindmaps linking quarterly team goals to promotion readiness — paired with an anti-burnout guard.
- **Culture Beacons:** Drop live map pings for Coffee/Chai breaks, Pantry sweets/delicacies, and office events.
- **Confidential Workplace Safety Shield:** Always-reachable, anonymous-by-default harassment and safety reporting with owner-scoped Amplify authorization.

---

## Architecture & Tech Stack (`$0.00/mo` Free Tier)

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS (Light & Dark native) |
| Backend & Auth | AWS Amplify Gen 2 (`defineAuth`, `defineData` — Cognito + AppSync + DynamoDB) |
| Infrastructure as Code | Terraform (`aws_amplify_app`, `aws_amplify_branch`, HSTS/CSP/XFO security headers) |
| Quality & Security | Vitest unit tests + automated `scripts/devsecops_gate.sh` |

---

## Local Development

```bash
npm install
npm run dev       # http://127.0.0.1:4174
npm run test      # Run Vitest unit suite
npm run gate      # Run full DevSecOps pre-deploy gate
npm run build     # Production Vite bundle
```

---

## Terraform Deployment (AWS Amplify Hosting)

```bash
cd terraform
terraform init
terraform validate
export TF_VAR_github_access_token="your_github_pat"
terraform plan
terraform apply
```

---

## Privacy & Security Principles

- **Zero off-campus tracking:** Leaving the office geofence or disconnecting from office Wi-Fi immediately sets `monitoringActive = false` and wipes `deskCoords = null`.
- **Least-privilege data access:** `SafetyReport` and `CommuteTrip` models enforce `allow.owner()` in `amplify/data/resource.ts`.
- **Hardened headers:** Strict `Content-Security-Policy` (`object-src 'none'`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, and `Permissions-Policy`.
