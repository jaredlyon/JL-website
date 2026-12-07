#!/bin/sh
set -eu

src=${SFMTA_SRC:-/home/jlyon/src/herdr-sfmta}
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
vendor="$root/desktop/src/sfmta/vendor"
art="$root/public/sfmta/art"
revision=$(git -C "$src" rev-parse HEAD)

# Validate the inputs before replacing the generated copies.
for name in world placement layout livery sky sftime calendar crown demo draw art.gen; do
  test -f "$src/mods/herdr-sfmta/$name.js"
done
test -f "$src/LICENSE"
test -f "$src/LICENSE-ART"
test -d "$src/mods/herdr-sfmta/art"
mkdir -p "$vendor" "$art"
for name in world placement layout livery sky sftime calendar crown demo draw art.gen; do
  cp "$src/mods/herdr-sfmta/$name.js" "$vendor/$name.js"
done
cp "$src/LICENSE" "$vendor/LICENSE"
cp "$src/LICENSE-ART" "$vendor/LICENSE-ART"
rsync -a --delete "$src/mods/herdr-sfmta/art/" "$art/"
printf '%s\n' "$revision" > "$vendor/VERSION"
