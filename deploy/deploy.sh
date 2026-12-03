#!/usr/bin/env bash
# Sunucuda çalışır: son kodu çeker, derler, atomik olarak yayına alır.
#   bash deploy/deploy.sh
# İlk kurulum için deploy/SERVER.md. Gereken: git, node 20+, npm.
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCH=${EZBER_BRANCH:-main}
WEB=${EZBER_WEB:-/var/www/ezber}

git fetch origin "$BRANCH"
git checkout -q "$BRANCH"
git reset -q --hard "origin/$BRANCH"
npm ci --no-audit --no-fund
npm run build

rel="$WEB-releases/$(date -u +%Y%m%d%H%M%S)"
mkdir -p "$rel"
cp -a dist/. "$rel/"
ln -sfn "$rel" "$WEB.new" && mv -Tf "$WEB.new" "$WEB"   # atomik geçiş
ls -1dt "$WEB"-releases/* | tail -n +4 | xargs -r rm -rf   # son 3 sürüm kalır
echo "yayında: $rel"
