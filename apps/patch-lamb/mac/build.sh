#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
app="$PWD/dist/PatchLamb.app"
mkdir -p "$app/Contents/MacOS"

# Replace the executable only once compilation succeeds, even if the lamb is running.
temp="$(mktemp -d "$PWD/dist/.patchlamb.XXXXXX")"
trap 'rm -rf "$temp"' EXIT
swiftc -swift-version 5 -O -framework AppKit mac/*.swift -o "$temp/PatchLamb"
mkdir -p "$temp/AppIcon.iconset" "$app/Contents/Resources"
PATCH_LAMB_ICONSET="$temp/AppIcon.iconset" "$temp/PatchLamb"
iconutil -c icns "$temp/AppIcon.iconset" -o "$app/Contents/Resources/AppIcon.icns"
mv -f "$temp/PatchLamb" "$app/Contents/MacOS/PatchLamb"
cp mac/Info.plist "$app/Contents/Info.plist"
cp mac/sounds/*.wav "$app/Contents/Resources/"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
printf '%s\n' "$app"
