# FloorPulse — Serverless & Mid-Scale AWS Cost Projection

FloorPulse is engineered to run at **`$0.00/mo`** on the **AWS Amplify Gen 3 Basic Free Plan** for hackathons, demos, and small pilot teams, while scaling predictably on Aurora PostgreSQL Serverless v2 as headcount grows.

## Cost Tier Comparison

| Dimension | Pilot / Hackathon (≤ 50 users) | Mid-Scale Office (500 users) | Enterprise Campus (2,000 users) |
| :--- | :--- | :--- | :--- |
| **Amplify Gen 3 Plan** | Basic Free Plan | Pro / Production | Pro / Production |
| **Aurora PostgreSQL 17 ACUs** | Capped at `1 ACU` (auto-pauses on idle) | `0.5 – 4 ACU` auto-scaling | `1 – 8 ACU` + Read Replica / Proxy |
| **Backup Retention** | 1 day | 7 days (PITR) | 30 days (PITR + Cross-Region) |
| **Hosting + Managed WAF + CDN** | `$0.00/mo` (included free quota) | `~$15 – $25/mo` | `~$45 – $70/mo` |
| **Database Compute & Storage** | `$0.00/mo` (within free BCU-hours) | `~$45 – $85/mo` | `~$160 – $290/mo` |
| **Observability (30-day logs)** | `$0.00/mo` | `~$8 – $15/mo` | `~$25 – $45/mo` |
| **Estimated Monthly Total** | **`$0.00/mo`** | **`~$68 – $125/mo`** (`~$0.14–$0.25/user`) | **`~$230 – $405/mo`** (`~$0.12–$0.20/user`) |

## Key Cost-Control Invariants
- **Zero Idle Burn:** Presence rows auto-expire via `expires_at`, eliminating background cleanup workers.
- **No Unbounded Chat Blobs:** Study pod messages store compact AES-256-GCM ciphertexts with member-controlled deletion.
- **Data Minimization:** Operational logs use a 30-day retention cap (`terraform/backend.tf`) rather than 365-day storage bloat.
