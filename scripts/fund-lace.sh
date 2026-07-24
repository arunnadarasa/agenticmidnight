#!/usr/bin/env bash
# One-shot funder for the Lace wallet on the local Undeployed Midnight stack.
# Uses the official midnight-local-dev CLI:
#   https://github.com/midnightntwrk/midnight-local-dev
#
# Usage:
#   bun run midnight:fund <LACE_UNSHIELDED_ADDRESS>   # mn_addr_undeployed1…
set -euo pipefail

ADDRESS="${1:-}"
if [ -z "$ADDRESS" ]; then
  echo "Usage: bun run midnight:fund <LACE_UNSHIELDED_ADDRESS>"
  exit 1
fi

if ! command -v midnight-local-dev >/dev/null 2>&1; then
  echo "midnight-local-dev not installed. Clone and build once:"
  echo ""
  echo "  git clone https://github.com/midnightntwrk/midnight-local-dev.git /tmp/midnight-local-dev"
  echo "  cd /tmp/midnight-local-dev && npm install && npm run build"
  echo "  # then add /tmp/midnight-local-dev/bin to your PATH"
  exit 1
fi

midnight-local-dev faucet --to "$ADDRESS" --network undeployed
