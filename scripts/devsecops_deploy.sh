#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="${ROOT_DIR}/terraform"
AWS_REGION="${AWS_REGION:-ap-south-1}"
BRANCH_NAME="${BRANCH_NAME:-main}"

echo "============================================================"
echo "  FloorPulse Local DevSecOps Pipeline (Pre -> Deploy -> Post)"
echo "============================================================"

# ------------------------------------------------------------
# STAGE 1: PRE-DEPLOY SECURITY, QUALITY & IAC GATES (BLOCKING)
# ------------------------------------------------------------
echo ""
echo "[Stage 1/4] Running Pre-Deploy Unit Tests, Build & Security Gates..."
cd "${ROOT_DIR}"

npm run test
npm run build
npm run gate

if command -v trivy >/dev/null 2>&1; then
  echo "Running Trivy Terraform IaC misconfiguration scan..."
  trivy config --severity MEDIUM,HIGH,CRITICAL --exit-code 1 "${TF_DIR}"
  echo "Running Trivy filesystem secret & vulnerability scan..."
  trivy fs --scanners secret,vuln --skip-dirs node_modules,dist,.terraform --severity HIGH,CRITICAL --exit-code 1 "${ROOT_DIR}"
else
  echo "WARN: trivy not found locally (enforced in GitHub Actions CI)."
fi

# Verify AWS identity before touching infrastructure
aws sts get-caller-identity --output table >/dev/null
echo "PASS: AWS CLI credentials verified."

# ------------------------------------------------------------
# STAGE 2: TERRAFORM AMPLIFY HOSTING PROVISIONING
# ------------------------------------------------------------
echo ""
echo "[Stage 2/4] Provisioning AWS Amplify Hosting via Terraform (${AWS_REGION})..."

# Obtain GitHub OAuth token in-memory only (never written to disk or printed)
if [[ -z "${TF_VAR_github_access_token:-}" ]]; then
  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    export TF_VAR_github_access_token="$(gh auth token)"
  else
    echo "FAIL: Set TF_VAR_github_access_token or authenticate with 'gh auth login'."
    exit 1
  fi
fi

cd "${TF_DIR}"
terraform init -input=false
terraform validate
terraform plan -input=false -out=tfplan
terraform apply -input=false -auto-approve tfplan
rm -f tfplan

APP_ID="$(terraform output -raw amplify_app_id)"
LIVE_URL="$(terraform output -raw amplify_live_url)"
echo "PASS: Terraform provisioned Amplify App ID: ${APP_ID}"
echo "PASS: Target Live URL: ${LIVE_URL}"

# ------------------------------------------------------------
# STAGE 3: TRIGGER & MONITOR AMPLIFY RELEASE BUILD
# ------------------------------------------------------------
echo ""
echo "[Stage 3/4] Triggering AWS Amplify Release Build for branch '${BRANCH_NAME}'..."
JOB_ID="$(aws amplify start-job \
  --region "${AWS_REGION}" \
  --app-id "${APP_ID}" \
  --branch-name "${BRANCH_NAME}" \
  --job-type RELEASE \
  --query 'jobSummary.jobId' \
  --output text)"

echo "Amplify Job ID: ${JOB_ID} — waiting for build to succeed..."

MAX_ATTEMPTS=60
ATTEMPT=0
STATUS="PENDING"
while [[ "${ATTEMPT}" -lt "${MAX_ATTEMPTS}" ]]; do
  STATUS="$(aws amplify get-job \
    --region "${AWS_REGION}" \
    --app-id "${APP_ID}" \
    --branch-name "${BRANCH_NAME}" \
    --job-id "${JOB_ID}" \
    --query 'job.summary.status' \
    --output text)"
  echo "  [poll $((ATTEMPT + 1))/${MAX_ATTEMPTS}] Amplify build status: ${STATUS}"
  if [[ "${STATUS}" == "SUCCEED" ]]; then
    break
  fi
  if [[ "${STATUS}" == "FAILED" || "${STATUS}" == "CANCELLED" ]]; then
    echo "FAIL: Amplify job ${JOB_ID} ended with status ${STATUS}"
    exit 1
  fi
  ATTEMPT=$((ATTEMPT + 1))
  sleep 10
done

if [[ "${STATUS}" != "SUCCEED" ]]; then
  echo "FAIL: Timed out waiting for Amplify build ${JOB_ID} (last status: ${STATUS})"
  exit 1
fi

# ------------------------------------------------------------
# STAGE 4: POST-DEPLOY LIVE HTTPS & EDGE SECURITY AUDIT
# ------------------------------------------------------------
echo ""
echo "[Stage 4/4] Running Post-Deploy Live HTTPS & Security Header Audit..."

HEADERS="$(curl -sSI "${LIVE_URL}")"
HTTP_STATUS="$(printf '%s\n' "${HEADERS}" | head -n 1)"
echo "Live HTTP response: ${HTTP_STATUS}"

if ! printf '%s\n' "${HTTP_STATUS}" | grep -qE "200"; then
  echo "FAIL: Expected HTTP 200 from ${LIVE_URL}"
  exit 1
fi

for hdr in "strict-transport-security" "x-frame-options" "x-content-type-options" "referrer-policy"; do
  if printf '%s\n' "${HEADERS}" | grep -qi "${hdr}"; then
    echo "PASS: Live header '${hdr}' verified"
  else
    echo "FAIL: Missing live security header '${hdr}' on ${LIVE_URL}"
    exit 1
  fi
done

BODY="$(curl -sS "${LIVE_URL}")"
if printf '%s' "${BODY}" | grep -q "FloorPulse" && printf '%s' "${BODY}" | grep -q "object-src 'none'"; then
  echo "PASS: Live HTML title & strict CSP meta verified"
else
  echo "FAIL: Live HTML missing expected FloorPulse content or strict CSP"
  exit 1
fi

echo ""
echo "============================================================"
echo "  DEPLOY COMPLETE & POST-DEPLOY AUDIT PASSED!"
echo "  Live URL: ${LIVE_URL}"
echo "============================================================"
