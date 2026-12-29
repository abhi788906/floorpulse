# ADR-0001: AWS Amplify Gen 3 (PostgreSQL 17 + Better Auth) as Single Source of Truth

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
During earlier iterations, FloorPulse ran a Terraform-provisioned API Gateway + Lambda + DynamoDB + Cognito stack in `ap-south-1`. Migrating to **AWS Amplify Gen 3** introduced Managed Aurora PostgreSQL 17 with 18+ kernel-enforced Row-Level Security (RLS) policies and Better Auth in `us-east-1`. Running both backends simultaneously introduces dual-write consistency risk and auth confusion.

## Decision
1. **AWS Amplify Gen 3 (`https://floorpulse.amplify.app`)** is the **sole canonical production backend** for presence, blind KPI matchmaking, study pod history cutoffs, safety reports, and commute records.
2. `src/services/cloudApi.ts` automatically disables the legacy API Gateway path whenever `AMPLIFY_BACKEND_URL` is configured, unless `VITE_ENABLE_LEGACY_APIGW=true` is explicitly set.
3. The `terraform/` directory is retained strictly as an optional enterprise reference template (with Checkov/Terraform CI validation).

## Consequences
- Eliminates dual-write drift and split-brain auth sessions.
- All privacy invariants are enforced in one place: **PostgreSQL 17 RLS + `CHECK` constraints**.
