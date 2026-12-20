#!/usr/bin/env bash

set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
fonts_dir="$project_dir/app/_og/fonts"
source_dir="$project_dir/public/fonts"
work_dir=$(mktemp -d)

cleanup() {
  rm -rf "$work_dir"
}
trap cleanup EXIT

mkdir -p "$fonts_dir"

run_fonttools() {
  uv tool run --exclude-newer 3d --from "fonttools[woff]" "$@"
}

run_fonttools fonttools ttLib.woff2 decompress \
  "$source_dir/Exposure-205TF-EXPO-10.woff2" \
  --output-file "$work_dir/exposure.ttf"

run_fonttools fonttools ttLib.woff2 decompress \
  "$source_dir/OpenRunde-Medium.woff2" \
  --output-file "$work_dir/open-runde.ttf"

for font in exposure open-runde; do
  run_fonttools pyftsubset \
    "$work_dir/$font.ttf" \
    --glyphs="*" \
    --flavor=woff \
    --with-zopfli \
    --no-recalc-timestamp \
    --canonical-order \
    --output-file="$work_dir/$font.woff"
done

cp "$work_dir/exposure.woff" "$work_dir/open-runde.woff" "$fonts_dir"
