# AWS Agent Toolkit (`aws-amplify` Skill) Verification

FloorPulse was architected and deployed using the official **`aws-amplify` (v3)** skill installed via the **AWS Agent Toolkit**.

## 1. Skill Installation

```bash
aws agent-toolkit --region us-east-1 search-skills --search-query amplify
aws agent-toolkit --region us-east-1 add-skill --skill-name aws-amplify
```

- **Installed Skill Path (local dev machine):** `~/.agents/skills/aws-amplify/SKILL.md` (`name: aws-amplify`, `version: 3`)
- **AWS CLI Version:** `aws-cli/2.44.8` (`aws amplifygen3` enabled)

## 2. How the `aws-amplify` Skill Shaped FloorPulse

| Skill Reference Followed | Concrete Artifact in This Repository |
|---|---|
| `references/getting-started.md` | [`amplify.jsonc`](../amplify.jsonc) configured for Vite SPA (`dist`, `spa_fallback: "/index.html"`), Basic Free Plan (`maxBackendCapacityUnits: 1`, `backupRetentionDays: 1`), and Better Auth (`emailAndPassword`). |
| `references/backend-migrations-create.md` | [`migrations/20261228103500_floorpulse_privacy_rls.sql`](../migrations/20261228103500_floorpulse_privacy_rls.sql) — 14-digit UTC timestamp naming, `text` `owner_id` columns defaulting to `auth.uid()`, explicit grants, and `enable row level security` on all 6 tables. |
| `references/backend-auth-policies.md` | 18 PostgreSQL 17 RLS policies using `(select auth.uid())`, non-exposed `private` schema helpers (`private.my_pod_ids()`, `private.my_pod_cutoff()`), zero-disclosure `public.find_mutual_colearners()` RPC, and 3-persona Data API verification ([`tests/rls/verify-rls.mjs`](../tests/rls/verify-rls.mjs)). |
| `references/backend-sdk-client.md` & `backend-page-with-login.md` | [`vite.config.ts`](../vite.config.ts) build-time `define` for `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` + [`src/services/amplifyGen3Client.ts`](../src/services/amplifyGen3Client.ts) using `@aws-amplifygen3/backend-client-js`. |
