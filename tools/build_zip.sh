#!/usr/bin/env bash
# Build dist/clean-copy-<version>.zip for the Chrome Web Store.
# Only the files listed here ship. Same source gives the same bytes.
set -euo pipefail
cd "$(dirname "$0")/.."

FILES=(
  LICENSE manifest.json
  background.js license.js pro_state.js
  offscreen.html offscreen.js
  options.html options.js
  popup.html popup.js
  _locales/en/messages.json _locales/da/messages.json
  icons/icon16.png icons/icon48.png icons/icon128.png
)

VERSION="$(node -p "require('./manifest.json').version")"
mkdir -p dist
OUT="$PWD/dist/clean-copy-${VERSION}.zip"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

export TZ=UTC
for f in "${FILES[@]}"; do
  install -D -m 644 "$f" "$STAGE/$f"
  touch -d '2020-01-01T00:00:00Z' "$STAGE/$f"
done
rm -f "$OUT"
(cd "$STAGE" && zip -q -X "$OUT" "${FILES[@]}")

unzip -l "$OUT"
sha256sum "$OUT"
