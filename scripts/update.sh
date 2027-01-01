#!/usr/bin/env bash
# Update the app from the latest GitHub release of brodrigos/iphone6-dock.
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"
exec .venv/bin/python -m dock --update "$@"
