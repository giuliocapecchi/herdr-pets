#!/usr/bin/env bash
# Installs Herdr Pets into a Herdr desktop home: the `pets` mod and the `pets` layout.
# Anything it would replace is moved to backups/pets-<time>/ first. It never switches your layout
# and never touches settings.json or programs.json.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HERDR_HOME="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
STAMP="$(date +%Y%m%d-%H%M%S)"
# Outside mods/ and layouts/: a backed-up mod folder left in mods/ would load as a mod of its own.
BACKUP="$HERDR_HOME/backups/pets-$STAMP"

fail() { echo "install.sh: $*" >&2; exit 1; }

[ -d "$HERDR_HOME/mods" ] && [ -d "$HERDR_HOME/layouts" ] \
  || fail "no Herdr home at $HERDR_HOME (it needs mods/ and layouts/). Open Herdr once, or set HERDR_APP_HOME."

keep_aside() {
  if [ -e "$HERDR_HOME/$1" ]; then
    mkdir -p "$(dirname "$BACKUP/$1")"
    mv "$HERDR_HOME/$1" "$BACKUP/$1"
    echo "  moved the old $1 to backups/pets-$STAMP/"
  fi
}

echo "Installing Herdr Pets into $HERDR_HOME"
keep_aside "mods/pets"
mkdir -p "$HERDR_HOME/mods/pets"
# The tests stay in the repo: they need node, the mod doesn't.
(cd "$REPO/mods/pets" && find . -path ./tests -prune -o -type f -print | while read -r f; do
  mkdir -p "$HERDR_HOME/mods/pets/$(dirname "$f")"; cp "$f" "$HERDR_HOME/mods/pets/$f"; done)
for file in pets.json pets.svg; do
  keep_aside "layouts/$file"
  cp "$REPO/layouts/$file" "$HERDR_HOME/layouts/$file"
done

if command -v herdr-app >/dev/null; then
  (cd "$HERDR_HOME" && herdr-app check mods/pets) || fail "mods/pets did not load; see the message above."
else
  echo "  herdr-app isn't on PATH: skipped the check."
fi

echo "Done. Press ctrl-shift-l in Herdr until you reach Pets, or run:"
echo "  herdr-app do layout.switch '{\"name\":\"pets\"}'"
