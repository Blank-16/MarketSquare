#!/bin/sh

set -eu

PERFORMANCE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
. "$PERFORMANCE_DIR/toolchain.env"

inspect_profile() {
  docker run --rm \
    --read-only \
    --cap-drop ALL \
    --security-opt no-new-privileges:true \
    --volume "$PERFORMANCE_DIR:/scripts:ro" \
    --env K6_NO_USAGE_REPORT=true \
    "$K6_IMAGE" inspect "$@" /scripts/catalog.js
}

expect_rejection() {
  description=$1
  shift
  if inspect_profile "$@" >/dev/null 2>&1; then
    printf 'Expected configuration rejection: %s\n' "$description" >&2
    exit 1
  fi
}

sh -n "$PERFORMANCE_DIR/run.sh"
inspect_profile --env MARKETPLACE_LOAD_PROFILE=smoke >/dev/null
inspect_profile --env MARKETPLACE_LOAD_PROFILE=baseline >/dev/null
inspect_profile \
  --env MARKETPLACE_LOAD_PROFILE=capacity \
  --env MARKETPLACE_TARGET_RPS=90 \
  --env MARKETPLACE_TEST_DURATION=10m >/dev/null

expect_rejection \
  "capacity profile without an explicit target" \
  --env MARKETPLACE_LOAD_PROFILE=capacity
expect_rejection \
  "production traffic without explicit approval" \
  --env MARKETPLACE_DEPLOYMENT=production
expect_rejection \
  "unencrypted remote target" \
  --env MARKETPLACE_BASE_URL=http://shop.example.com/api/v1

printf 'Validated smoke, baseline, capacity, and safety configurations with %s.\n' "$K6_IMAGE"
