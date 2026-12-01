#!/usr/bin/env bash
# Installs Herdr Pets into a Herdr desktop home: the `pets` mod and the `pets` layout.
# Anything it would replace is moved to backups/pets-<time>/ first. It never switches your layout
# and never touches settings.json or programs.json.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HERDR_HOME="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
STAMP="$(date +%Y%m%d-%H%M%S)-$$"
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

# A mod or layout called pets that this script didn't install isn't ours to move: Herdr's rule is
# never to overwrite a name clash. HERDR_PETS_REPLACE=1 moves it to backups/ anyway.
MARK="mods/pets/.herdr-pets"
if [ ! -e "$HERDR_HOME/$MARK" ] && [ "${HERDR_PETS_REPLACE:-}" != 1 ]; then
  for name in mods/pets layouts/pets.json layouts/pets.svg; do
    [ -e "$HERDR_HOME/$name" ] && fail "$HERDR_HOME/$name exists and wasn't installed by Herdr Pets. Move it away, or run with HERDR_PETS_REPLACE=1 to move it to backups/."
  done
fi

echo "Installing Herdr Pets into $HERDR_HOME"
# Build and check the mod next to its place before anything existing moves: Herdr hot-reloads
# mods/, so it goes in at once, and a mod that doesn't load never replaces one that does.
STAGE="$(mktemp -d "$HERDR_HOME/.pets-install.XXXXXX")"
trap 'rm -rf -- "$STAGE"' EXIT
cp "$REPO"/mods/pets/*.js "$REPO/mods/pets/mod.json" "$STAGE/"
touch "$STAGE/.herdr-pets"
if command -v herdr-app >/dev/null; then
  (cd "$HERDR_HOME" && herdr-app check "$STAGE" >/dev/null) || {
    (cd "$HERDR_HOME" && herdr-app check "$STAGE") || true
    fail "the mod did not load (see above); nothing was changed."
  }
else
  echo "  herdr-app isn't on PATH: skipped the check."
fi

keep_aside "mods/pets"
mv "$STAGE" "$HERDR_HOME/mods/pets"
for file in pets.json pets.svg; do
  keep_aside "layouts/$file"
  cp "$REPO/layouts/$file" "$HERDR_HOME/layouts/$file"
done

echo "Done. Press ctrl-shift-l in Herdr until you reach Pets, or run:"
echo "  herdr-app do layout.switch '{\"name\":\"pets\"}'"
