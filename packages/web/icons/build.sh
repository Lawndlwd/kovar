#!/bin/sh
# Makes the app's icons in public/ from the drawings here (needs rsvg-convert: brew install librsvg).
#   tab.svg     the logo simplified for 16–48 px (browser tabs): favicon.svg, favicon.ico
#   logo.svg    the full logo, rounded: the app icons (192, 512)
#   square.svg  the full logo on a full square, inside the safe zone: Android (maskable) and Apple icons
#   og.svg      the picture a pasted link shows (1200×630)
set -e
cd "$(dirname "$0")"
out=../public
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp tab.svg "$out/favicon.svg"
rsvg-convert -w 192 -h 192 logo.svg -o "$out/icon-192.png"
rsvg-convert -w 512 -h 512 logo.svg -o "$out/icon-512.png"
rsvg-convert -w 512 -h 512 square.svg -o "$out/icon-maskable-512.png"
rsvg-convert -w 180 -h 180 square.svg -o "$out/apple-touch-icon.png"
rsvg-convert -w 1200 -h 630 og.svg -o "$out/og-image.png"
for n in 16 32 48; do rsvg-convert -w "$n" -h "$n" tab.svg -o "$tmp/$n.png"; done
# favicon.ico: the three sizes, each a PNG inside the icon file.
python3 - "$tmp" "$out/favicon.ico" <<'PY'
import pathlib, struct, sys
src, dest = sys.argv[1], sys.argv[2]
images = [(n, pathlib.Path(f"{src}/{n}.png").read_bytes()) for n in (16, 32, 48)]
offset = 6 + 16 * len(images)
entries, data = b"", b""
for n, png in images:
    entries += struct.pack("<BBBBHHII", n, n, 0, 0, 1, 32, len(png), offset + len(data))
    data += png
pathlib.Path(dest).write_bytes(struct.pack("<HHH", 0, 1, len(images)) + entries + data)
PY
echo "icons written to $out"
