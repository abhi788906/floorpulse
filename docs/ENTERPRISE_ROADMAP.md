# FloorPulse — Enterprise Scale & Post-Hackathon Roadmap

Items below are intentionally scoped out of the `$0.00/mo` Amplify Gen 3 Basic Plan hackathon build so that every live feature is 100% verifiable with zero misleading placeholders.

## 1. Multi-Campus & High-Concurrency Backend
- **Aurora Scaling & Pooling:** Upgrade `maxBackendCapacityUnits` from `1` to `4–16 ACU` with RDS Proxy connection pooling and `pgbench` RLS latency benchmarks under concurrent multi-pod load.
- **Multi-Tenant Isolation:** Add `org_id` + `campus_id` columns across all tables with tenant-scoped RLS predicates.
- **Disaster Recovery:** Target `RPO < 5 min` (Aurora PITR + cross-region backup) and `RTO < 15 min` with blue/green canary releases and remote S3 + DynamoDB Terraform state locking.
- **Resilience & Observability:** Per-user WAF rate-limiting rules, SQS dead-letter queues for async safety/commute webhooks, request-ID correlation across edge and DB logs, and custom AWS X-Ray subsegments for privacy-critical paths.

## 2. Cryptographic & Security Evolution
- **Multi-Device E2EE Key Distribution:** WebCrypto ECDH per-user identity keys + encrypted key-backup envelopes so study pod history decrypts cleanly across devices without server plaintext visibility.
- **Nonce-Based CSP & Self-Hosted Fonts:** Replace `'unsafe-inline'` styles with per-request CSP nonces, add a `report-to` CSP telemetry endpoint, and self-host WOFF2 fonts (removing external font CDN requests).
- **Dual-Approval EthicsDesk Elevation:** Require two independent administrators to grant `ethics_desk_reviewers` membership.
- **Dynamic Testing:** Add scheduled k6 load tests against staging, Stryker mutation testing, and OWASP ZAP DAST scans.

## 3. Enterprise Product Integrations
- **Live Calendar & Messaging Bridges:** OAuth integrations for Google/Microsoft Calendar (Focus Coach meeting awareness) and Slack/Teams webhooks (replacing labeled `SIMULATED DEMO` connectors).
- **SMS / WhatsApp Commute OTP:** Amazon Pinpoint / SNS transactional OTP delivery for Safe Commute boarding verification.
- **Compliance Export Console:** CSV/JSON signed audit export for EthicsDesk officers.
