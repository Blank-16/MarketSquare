#!/bin/sh

set -eu

PERFORMANCE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RESULTS_DIR="$PERFORMANCE_DIR/results"
. "$PERFORMANCE_DIR/toolchain.env"
LOAD_PROFILE=${MARKETPLACE_LOAD_PROFILE:-smoke}
DEPLOYMENT=${MARKETPLACE_DEPLOYMENT:-local}
RUN_ID=${MARKETPLACE_RUN_ID:-"$LOAD_PROFILE-$(date -u +%Y%m%dT%H%M%SZ)"}
SUITE=${MARKETPLACE_LOAD_SUITE:-catalog}
case "$SUITE" in
  catalog) SCRIPT=catalog.js ;;
  cart) SCRIPT=cart.js ;;
  *) printf 'Unsupported MARKETPLACE_LOAD_SUITE: %s\n' "$SUITE" >&2; exit 2 ;;
esac
RESULT_NAME=$(printf '%s' "$RUN_ID" | tr -c 'A-Za-z0-9_-' '-')

mkdir -p "$RESULTS_DIR"

docker run --rm \
  --network host \
  --user "$(id -u):$(id -g)" \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m,mode=1777 \
  --volume "$PERFORMANCE_DIR:/scripts:ro" \
  --volume "$RESULTS_DIR:/results" \
  --env K6_NO_USAGE_REPORT=true \
  "$K6_IMAGE" run \
  --env MARKETPLACE_BASE_URL="${MARKETPLACE_BASE_URL:-http://localhost:8080/api/v1}" \
  --env MARKETPLACE_DEPLOYMENT="$DEPLOYMENT" \
  --env MARKETPLACE_LOAD_PROFILE="$LOAD_PROFILE" \
  --env MARKETPLACE_PRODUCTION_APPROVED="${MARKETPLACE_PRODUCTION_APPROVED:-no}" \
  --env MARKETPLACE_RESULT_PATH="/results/$RESULT_NAME.json" \
  --env MARKETPLACE_RUN_ID="$RUN_ID" \
  --env MARKETPLACE_TARGET_RPS="${MARKETPLACE_TARGET_RPS:-}" \
  --env MARKETPLACE_TEST_DURATION="${MARKETPLACE_TEST_DURATION:-5m}" \
  --env MARKETPLACE_LOAD_USERS \
  "/scripts/$SCRIPT"
