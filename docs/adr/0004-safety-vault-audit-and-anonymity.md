# ADR-0004: Safety Vault Access Audit, Jurisdiction Awareness & Retention

- **Status:** Accepted
- **Date:** 2026-12-29

## Context
Workplace harassment and safety reports require both confidentiality and legal honesty: authenticated Better Auth sessions protect against spam and enforce `owner_id` RLS, while statutory processes (India PoSH Act 2013, US EEOC, EU/UK GDPR) require signed formal filings and bounded data retention.

## Decision
1. Add an append-only `public.safety_audit_log` table recording every `VIEWED`, `STATUS_UPDATED`, and `EXPORTED_FOR_IC` action by `ethics_desk_reviewers`.
2. Present jurisdiction-aware guidance (`India PoSH`, `US EEOC`, `EU/UK GDPR`) in `SafetyShieldModal.tsx` alongside a **90-day post-resolution purge policy**.
3. Disclose transparently that session authentication isolates access while display names are stripped from case views.
