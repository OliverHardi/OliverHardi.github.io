#!/bin/sh
# Makes web-sized JPEG copies of every PNG under images/<project>/ into images/<project>/web/.
# Run from the repo root on macOS:  sh scripts/make-web-images.sh
# Originals are kept; the site shows the web copies and links to the originals.
set -e
for dir in images/*/; do
  [ -d "$dir" ] || continue
  for png in "$dir"*.png; do
    [ -f "$png" ] || continue
    mkdir -p "${dir}web"
    out="${dir}web/$(basename "${png%.png}").jpg"
    [ -f "$out" ] && continue
    sips -s format jpeg -s formatOptions 82 -Z 1600 "$png" --out "$out" >/dev/null
    echo "made $out"
  done
done
