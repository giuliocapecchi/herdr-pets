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
# Build the mod next to its place, then move it in at once: Herdr hot-reloads mods/, and a
# half-copied folder would load. Only the mod's own files go: no tests, no editor leftovers.
STAGE="$HERDR_HOME/.pets-install-$STAMP"
mkdir -p "$STAGE"
trap 'rm -rf "$STAGE"' EXIT
cp "$REPO"/mods/pets/*.js "$REPO/mods/pets/mod.json" "$STAGE/"
keep_aside "mods/pets"
mv "$STAGE" "$HERDR_HOME/mods/pets"
for file in pets.json pets.svg; do
  keep_aside "layouts/$file"
  cp "$REPO/layouts/$file" "$HERDR_HOME/layouts/$file"
done

if command -v herdr-app >/dev/null; then
  if ! (cd "$HERDR_HOME" && herdr-app check mods/pets); then
    # Put the previous version back, if there was one, so Herdr keeps working.
    if [ -d "$BACKUP/mods/pets" ]; then
      rm -rf "$HERDR_HOME/mods/pets" && mv "$BACKUP/mods/pets" "$HERDR_HOME/mods/pets"
      fail "mods/pets did not load (see above); restored the previous version."
    fi
    fail "mods/pets did not load; see the message above."
  fi
else
  echo "  herdr-app isn't on PATH: skipped the check."
fi

echo "Done. Press ctrl-shift-l in Herdr until you reach Pets, or run:"
echo "  herdr-app do layout.switch '{\"name\":\"pets\"}'"
