#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0
FAIL=0

check() {
  local name="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "PASS: $name"
    PASS=$((PASS + 1))
  else
    echo "FAIL: $name"
    FAIL=$((FAIL + 1))
  fi
}

check "Zero hardcoded AWS access keys (AKIA/ASIA)" bash -c "! grep -rnE '(AKIA|ASIA)[0-9A-Z]{16}' '$ROOT/src' '$ROOT/amplify' '$ROOT/terraform'"
check "Zero hardcoded GitHub/API tokens" bash -c "! grep -rnE '(ghp_[A-Za-z0-9]{20,}|api_token\s*[:=]\s*\"[^\"]{10,}\")' '$ROOT/src' '$ROOT/amplify' '$ROOT/terraform'"
check "Zero private keys committed" bash -c "! grep -rnE 'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY' '$ROOT/src' '$ROOT/amplify' '$ROOT/terraform'"
check "Strict Content-Security-Policy present" grep -q "object-src 'none'" "$ROOT/index.html"
check "Zero eval() or document.write() calls" bash -c "! grep -rnE '\beval\s*\(|document\.write\s*\(' '$ROOT/src'"
check "Zero transition-all utility regressions" bash -c "! grep -rn 'transition-all' '$ROOT/src'"
check "Reduced motion accessibility honored" grep -q "prefers-reduced-motion: reduce" "$ROOT/src/styles/tokens.css"
check "Owner-scoped privacy on SafetyReport and CommuteTrip" grep -q "allow.owner()" "$ROOT/amplify/data/resource.ts"
check "Terraform Amplify Hosting resource defined" grep -q 'resource "aws_amplify_app" "floorpulse"' "$ROOT/terraform/main.tf"
check "Unit test suite passes" bash -c "cd '$ROOT' && npm run test"

echo "=== FloorPulse DevSecOps Gate: $PASS passed, $FAIL failed ==="
[ "$FAIL" -eq 0 ]
