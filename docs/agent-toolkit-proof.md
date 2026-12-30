# AWS Agent Toolkit (`aws-amplify` Skill) Verification

FloorPulse was architected, hardened, and deployed using the official **`aws-amplify` (v3)** skill installed via the **AWS Agent Toolkit**.

## 1. Verbatim Skill Installation & Verification Log

```bash
aws agent-toolkit --region us-east-1 search-skills --search-query amplify
aws agent-toolkit --region us-east-1 add-skill --skill-name aws-amplify
aws agent-toolkit --region us-east-1 list-skills
```

Verbatim CLI output:

```text
  Installed aws-amplify (v3) to Codex — ~/.agents/skills/.
  Installed aws-amplify (v3) to Cursor — ~/.cursor/skills.
  Installed aws-amplify (v3) to Kiro — ~/.kiro/skills
```

```json
{
    "skills": [
        {
            "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
            "name": "aws-amplify",
            "path": "~/.agents/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Cursor",
            "name": "aws-amplify",
            "path": "~/.cursor/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Kiro",
            "name": "aws-amplify",
            "path": "~/.kiro/skills/aws-amplify/SKILL.md"
        }
    ]
}
```

- **Installed Skill Version:** `aws-amplify` (v3)
- **AWS CLI Version:** `aws-cli/2.44.8` (`aws amplifygen3` enabled, deployed to `us-east-1`)

## 2. How the `aws-amplify` Skill Shaped FloorPulse

| Skill Reference Followed | Concrete Artifact in This Repository |
|---|---|
| `references/getting-started.md` | [`amplify.jsonc`](../amplify.jsonc) configured for Vite SPA (`dist`, `spa_fallback: "/index.html"`), Basic Free Plan (`maxBackendCapacityUnits: 1`, `backupRetentionDays: 1`), and Better Auth (`emailAndPassword`). |
| `references/backend-migrations-create.md` | 5 immutable 14-digit UTC PostgreSQL 17 migrations: [`20261228103500_floorpulse_privacy_rls.sql`](../migrations/20261228103500_floorpulse_privacy_rls.sql), [`20261229120000_hardening_audit_and_ttl.sql`](../migrations/20261229120000_hardening_audit_and_ttl.sql), [`20261230033000_fix_pod_rls_and_safety_privacy.sql`](../migrations/20261230033000_fix_pod_rls_and_safety_privacy.sql), [`20261230041500_multiplayer_live_logout_grace.sql`](../migrations/20261230041500_multiplayer_live_logout_grace.sql), and [`20261230121500_live_campus_chat_and_bubbles.sql`](../migrations/20261230121500_live_campus_chat_and_bubbles.sql). |
| `references/backend-auth-policies.md` | PostgreSQL 17 RLS policies using `(select auth.uid())`, non-exposed `private` schema helpers (`private.my_pod_ids()`, `private.my_pod_cutoff()`), zero-disclosure `public.find_mutual_colearners()` RPC, `wipe_my_presence()` SHA-256 receipt RPC, and **11/11 live production kernel RLS proofs** ([`tests/rls/verify-rls.mjs`](../tests/rls/verify-rls.mjs)). |
| `references/backend-sdk-client.md` & `backend-page-with-login.md` | [`vite.config.ts`](../vite.config.ts) build-time `define` for `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` + [`src/services/amplifyGen3Client.ts`](../src/services/amplifyGen3Client.ts) using `@aws-amplifygen3/backend-client-js`. |
| `references/deploy.md` | Deployed live via `aws amplifygen3 deploy -e production --region us-east-1` to **`https://floorpulse.amplify.app`** (`$0.00` net payable on Free Tier) with automated daily keep-alive ([`.github/workflows/amplify-keepalive.yml`](../.github/workflows/amplify-keepalive.yml)). |
