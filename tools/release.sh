#!/usr/bin/env bash
# Build the downloadable release archive with checksums.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="${1:-3.1.0}"
cd "$ROOT"
node tools/build.mjs
node tests/core.test.mjs
mkdir -p dist
ZIP="dist/deep-archive-${VERSION}.zip"
rm -f "$ZIP" dist/SHA256SUMS
zip -qr "$ZIP" index.html game.js css js README.md LICENSE screenshot.png tests tools package.json -x 'dist/*' '*.DS_Store'
( cd dist && sha256sum "deep-archive-${VERSION}.zip" > SHA256SUMS )
echo "release: $ROOT/$ZIP"
cat dist/SHA256SUMS
unzip -tq "$ZIP"
