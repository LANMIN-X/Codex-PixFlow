#!/bin/bash
# Build the manual installer from the exact archive used by the signed updater.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(cat VERSION)
out=${1:-dist}
name="Codex-PixFlow-$version-darwin-arm64"
archive="$out/$name.tar.gz"
vol="Codex PixFlow"
app="$vol.app"
mount="/Volumes/$vol"
[[ ! -e "$mount" ]] || { echo "请先推出 $mount"; exit 1; }
mkdir -p "$PWD/dist/qa/packaging"
work=$(mktemp -d "$PWD/dist/qa/packaging/dmg.XXXXXX")
export TMPDIR="$work" TMP="$work" TEMP="$work"
device=
cleanup() {
    if [[ -n "$device" ]]; then hdiutil detach "$device" -quiet || true; fi
    rm -rf "$work"
}
trap cleanup EXIT
tar -xzf "$archive" -C "$work"
codesign --verify --deep --strict "$work/$app"
[[ $(plutil -extract CFBundleShortVersionString raw "$work/$app/Contents/Info.plist") == "$version" ]]
hdiutil create -quiet -size 160m -fs HFS+ -volname "$vol" "$work/base.dmg"
attach() {
    hdiutil attach -nobrowse -noautoopen "$1" -mountpoint "$mount" -plist >"$work/attach.plist"
    device=$(plutil -extract system-entities.0.dev-entry raw "$work/attach.plist")
}
attach "$work/base.dmg"
ditto "$work/$app" "$mount/$app"
ln -s /Applications "$mount/Applications"
osascript <<'APPLE'
tell application "Finder"
    tell disk "Codex PixFlow"
        open
        set w to container window
        set current view of w to icon view
        set toolbar visible of w to false
        set statusbar visible of w to false
        set bounds of w to {180, 160, 740, 468}
        set opts to icon view options of w
        set arrangement of opts to not arranged
        set icon size of opts to 112
        set text size of opts to 13
        set position of item "Codex PixFlow.app" to {143, 124}
        set position of item "Applications" to {413, 124}
        update without registering applications
        delay 1
        close w
    end tell
end tell
APPLE
sleep 2
test -s "$mount/.DS_Store"
hdiutil detach "$device" -quiet
device=
hdiutil convert "$work/base.dmg" -quiet -format UDZO -imagekey zlib-level=9 -o "$work/$name.dmg"
hdiutil verify -quiet "$work/$name.dmg"
attach "$work/$name.dmg"
[[ $(readlink "$mount/Applications") == /Applications ]]
codesign --verify --deep --strict "$mount/$app"
diff -qr "$work/$app" "$mount/$app"
ditto "$mount/$app" "$work/copied/$app"
codesign --verify --deep --strict "$work/copied/$app"
diff -qr "$work/$app" "$work/copied/$app"
hdiutil detach "$device" -quiet
device=
mv "$work/$name.dmg" "$out/$name.dmg"
(cd "$out" && shasum -a 256 "$name.dmg" > "$name.dmg.sha256" && cat "$name.dmg.sha256")
