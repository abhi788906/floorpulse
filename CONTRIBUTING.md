# Contributing to FloorPulse

Thank you for your interest in contributing to **FloorPulse** (MIT Licensed).

## Local Development
```bash
npm ci
npm test        # Run Vitest unit, contract, fault-injection & snapshot suites
npm run build   # TypeScript typecheck + Vite production build
npm run gate    # Run DevSecOps static & privacy gate
npm run dev     # Launch local preview at http://localhost:4174
```

## Privacy-First Guardrails (Required for All PRs)
1. **Zero Off-Campus Coordinates:** Never persist `desk_x` / `desk_y` when `in_campus = false`.
2. **Kernel-Enforced RLS:** Any new PostgreSQL table in `migrations/` MUST enable `row level security`, grant zero `anon` read access to PII, and include negative isolation tests.
3. **Honest Security Boundaries:** Never present client-side checks (browser GPS, localStorage) or simulated demo connectors as server-enforced guarantees.
4. **Protected `main` Branch:** All changes must go through a feature branch PR passing all GitHub Actions DevSecOps checks (Vitest, Build, Checkov, Semgrep, Trivy, Gitleaks, Terraform Validate).

## Reporting Issues & Feedback
Open a GitHub Issue with the label `privacy`, `accessibility`, `bug`, or `enhancement`. Security vulnerabilities should be reported privately to the repository maintainer before public disclosure.
