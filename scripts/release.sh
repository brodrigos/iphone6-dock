#!/usr/bin/env bash
# Bump VERSION, commit, create tag vX.Y.Z and push. The GitHub workflow publishes the release,
# and the PC updates itself from it.
# Usage: scripts/release.sh 0.2.0
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

if [ $# -lt 1 ]; then
  echo "Uso: scripts/release.sh <versao>   ex.: scripts/release.sh 0.2.0" >&2
  exit 2
fi
VER="${1#v}"
TAG="v$VER"

printf '%s\n' "$VER" > VERSION
git add VERSION
git commit -m "Release $TAG"
git tag -a "$TAG" -m "Release $TAG"
git push origin main
git push origin "$TAG"

echo "Tag $TAG enviada. O GitHub Actions vai testar, gerar o pacote e publicar a release."
echo "O PC busca a release nova em até 5 minutos, ou rode agora: scripts/update.sh"
