#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="${ROOT_DIR}/terraform"
AWS_REGION="${AWS_REGION:-ap-south-1}"
BRANCH_NAME="${BRANCH_NAME:-main}"
DIST_ZIP="/tmp/floorpulse-dist-$$.zip"

cleanup() {
  rm -f "${DIST_ZIP}" "${TF_DIR}/tfplan"
}
trap cleanup EXIT

echo "============================================================"
echo "  FloorPulse Local DevSecOps Pipeline (Zero GitHub Keys)"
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

aws sts get-caller-identity --output table >/dev/null
echo "PASS: AWS CLI credentials verified."

# ------------------------------------------------------------
# STAGE 2: TERRAFORM STANDALONE AMPLIFY HOSTING PROVISIONING
# ------------------------------------------------------------
echo ""
echo "[Stage 2/4] Provisioning Standalone AWS Amplify Hosting via Terraform (${AWS_REGION})..."
cd "${TF_DIR}"
terraform init -input=false
terraform validate
terraform plan -input=false -out=tfplan
terraform apply -input=false -auto-approve tfplan
rm -f tfplan

APP_ID="$(terraform output -raw amplify_app_id)"
LIVE_URL="$(terraform output -raw amplify_live_url)"
COGNITO_POOL_ID="$(terraform output -raw cognito_user_pool_id)"
COGNITO_CLIENT_ID="$(terraform output -raw cognito_user_pool_client_id)"
API_BASE_URL="$(terraform output -raw api_base_url)"
echo "PASS: Terraform provisioned Amplify App ID: ${APP_ID}"
echo "PASS: Terraform provisioned Cognito User Pool: ${COGNITO_POOL_ID}"
echo "PASS: Terraform provisioned Serverless API: ${API_BASE_URL}"
echo "PASS: Target Live URL: ${LIVE_URL}"

# ------------------------------------------------------------
# STAGE 3: BUILD WITH COGNITO + API OUTPUTS & DEPLOY ARTIFACT ZIP
# ------------------------------------------------------------
echo ""
echo "[Stage 3/4] Building Cognito + Live API dist/ and deploying directly to AWS Amplify..."
cd "${ROOT_DIR}"
VITE_COGNITO_USER_POOL_ID="${COGNITO_POOL_ID}" \
VITE_COGNITO_USER_POOL_CLIENT_ID="${COGNITO_CLIENT_ID}" \
VITE_API_BASE_URL="${API_BASE_URL}" \
npm run build
cd "${ROOT_DIR}/dist"
zip -qr "${DIST_ZIP}" .

DEPLOY_JSON="$(aws amplify create-deployment \
  --region "${AWS_REGION}" \
  --app-id "${APP_ID}" \
  --branch-name "${BRANCH_NAME}" \
  --output json)"

JOB_ID="$(printf '%s' "${DEPLOY_JSON}" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.jobId);")"
UPLOAD_URL="$(printf '%s' "${DEPLOY_JSON}" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.zipUploadUrl);")"

curl -sS --fail -X PUT -T "${DIST_ZIP}" "${UPLOAD_URL}"

aws amplify start-deployment \
  --region "${AWS_REGION}" \
  --app-id "${APP_ID}" \
  --branch-name "${BRANCH_NAME}" \
  --job-id "${JOB_ID}" >/dev/null

echo "Amplify Local Artifact Job ID: ${JOB_ID} — waiting for deployment..."

MAX_ATTEMPTS=40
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
  echo "  [poll $((ATTEMPT + 1))/${MAX_ATTEMPTS}] Amplify deploy status: ${STATUS}"
  if [[ "${STATUS}" == "SUCCEED" ]]; then
    break
  fi
  if [[ "${STATUS}" == "FAILED" || "${STATUS}" == "CANCELLED" ]]; then
    echo "FAIL: Amplify job ${JOB_ID} ended with status ${STATUS}"
    exit 1
  fi
  ATTEMPT=$((ATTEMPT + 1))
  sleep 5
done

if [[ "${STATUS}" != "SUCCEED" ]]; then
  echo "FAIL: Timed out waiting for Amplify deploy ${JOB_ID} (last status: ${STATUS})"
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

HEALTH_CODE="$(curl -sS -o /dev/null -w "%{http_code}" "${API_BASE_URL}/health")"
SAFETY_UNAUTH_CODE="$(curl -sS -o /dev/null -w "%{http_code}" "${API_BASE_URL}/safety")"
WORKSPACE_UNAUTH_CODE="$(curl -sS -o /dev/null -w "%{http_code}" "${API_BASE_URL}/workspace")"
if [[ "${HEALTH_CODE}" == "200" && "${SAFETY_UNAUTH_CODE}" == "401" && "${WORKSPACE_UNAUTH_CODE}" == "401" ]]; then
  echo "PASS: Live AWS API /health -> 200, unauth /safety -> 401, unauth /workspace -> 401 (Zero public presence exposure!)"
else
  echo "FAIL: Expected /health=200, /safety=401, /workspace=401; got ${HEALTH_CODE}, ${SAFETY_UNAUTH_CODE}, ${WORKSPACE_UNAUTH_CODE}"
  exit 1
fi

echo ""
echo "============================================================"
echo "  LOCAL DEVSECOPS DEPLOY COMPLETE & POST-AUDIT PASSED!"
echo "  Live URL: ${LIVE_URL}"
echo "============================================================"
