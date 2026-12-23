#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
app="$PWD/dist/PatchCat.app"
mkdir -p "$app/Contents/MacOS"

# Replace the executable only once compilation succeeds, even if the cat is running.
temp="$(mktemp -d "$PWD/dist/.patchcat.XXXXXX")"
trap 'rm -rf "$temp"' EXIT
swiftc -swift-version 5 -O -framework AppKit mac/*.swift -o "$temp/PatchCat"
mv -f "$temp/PatchCat" "$app/Contents/MacOS/PatchCat"
cp mac/Info.plist "$app/Contents/Info.plist"
mkdir -p "$app/Contents/Resources"
cp mac/sounds/*.wav "$app/Contents/Resources/"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
printf '%s\n' "$app"
