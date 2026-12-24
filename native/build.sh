#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p ../dist
work=$(mktemp -d ../dist/.mac-build.XXXXXX)
trap 'rm -rf "$work"' EXIT
app="$work/Codex PixFlow.app"
out="$app/Contents"
res="$out/Resources"
mkdir -p "$res" "$out/MacOS"
swiftc -O depth/main.swift -o "$out/MacOS/PixDepth"
codesign --force --sign - "$out/MacOS/PixDepth"
rm -rf "$res/Depth.mlmodelc"
export GOTOOLCHAIN=go1.27.5 GOSUMDB=sum.golang.org
version=$(cat ../VERSION)
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Invalid VERSION' >&2; exit 1; }
build=$(cat ../BUILD 2>/dev/null || printf %s "$version")
[[ $build =~ ^[0-9]+(\.[0-9]+){0,2}$ ]] || { echo 'Invalid BUILD' >&2; exit 1; }
identifier=local.imageflow.native
mygo=github.com/egoist/mygo
flags="-s -w -X $mygo.production=1 -X $mygo.packageIdentifier=$identifier -X $mygo.packageVersion=$version"
if [ "$(go env GOARCH)" = arm64 ]; then
    if [[ -n "${PIXF_RUNTIME_SEED_APP:-}" ]]; then
        # Local offline rebuild: only a previously verified, pinned 0.6.3 private runtime.
        seed="$PIXF_RUNTIME_SEED_APP"
        codesign --verify --deep --strict "$seed"
        codesign -dv "$seed" 2>&1 | grep -q 'Identifier=local.imageflow.native'
        [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$seed/Contents/Info.plist")" == 0.6.3 ]]
        printf '%s  %s\n' f68fe9be6743e095ef5ebf9dcb95bf5392c6f56b71ee0603bdcad91e9212351a "$seed/Contents/Resources/runtime/bin/python3.13" | shasum -a 256 -c --status
        [[ ! -e "$res/runtime" ]] || { echo 'Choose a fresh dist bundle for an offline seed' >&2; exit 1; }
        ditto "$seed/Contents/Resources/runtime" "$res/runtime"
    else
        bash package-python.sh "$res/runtime" "../dist/.python-downloads"
    fi
    /usr/bin/python3 package-v7.py "$res/runtime" "../dist/.python-downloads"
    site="$res/runtime/lib/python3.13/site-packages"
    find "$site" -type f \( -name '*.dylib' -o -name '*.so' \) -print0 |
        while IFS= read -r -d '' binary; do codesign --force --sign - --timestamp=none "$binary"; done
    "$res/runtime/bin/python3" -IB -c 'import numpy,scipy,cv2;from scipy.sparse.linalg import spsolve;assert (numpy.__version__,scipy.__version__,cv2.__version__)==("2.3.5","1.17.0","4.10.0")'
    feed=https://github.com/LANMIN-X/Codex-PixFlow/releases/latest/download/update-darwin-arm64.json
    flags+=" -X $mygo.packageUpdateFeed=$feed -X $mygo.packageUpdateKey=$(cat update.pub)"
fi
go build -tags mygo_updates -ldflags "$flags" -trimpath -o "$out/MacOS/ImageFlow" .
python3 -B package_resources.py mac "$res"
# Use the system mask on recent macOS. Command Line Tools alone lack Icon Composer.
actool="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}/usr/bin/actool"
if [[ -n "${PIXF_RUNTIME_SEED_APP:-}" && -f "$PIXF_RUNTIME_SEED_APP/Contents/Resources/Assets.car" ]]; then
    # The icon has not changed in this local build. Preserve its audited compiled asset.
    cp "$PIXF_RUNTIME_SEED_APP/Contents/Resources/"{Assets.car,ImageFlow.icns} "$res/"
elif [[ -x "$actool" ]]; then
    icons="$work/icons"
    mkdir -p "$icons"
    mkdir -p "$icons/ImageFlow.icon/Assets"
    cp brand/icon.json "$icons/ImageFlow.icon/"
    cp brand/mark.svg "$icons/ImageFlow.icon/Assets/"
    "$actool" --compile "$PWD/$res" --output-format human-readable-text --platform macosx --minimum-deployment-target 13.0 \
        --app-icon ImageFlow --output-partial-info-plist "$icons/info.plist" "$icons/ImageFlow.icon"
else
    echo "Icon Composer unavailable, using the prebuilt macOS icon" >&2
    rm -f "$res/Assets.car"
    cp ImageFlow.icns "$res/"
fi
clang -std=c11 -O3 -Wall -Wextra -Werror -fvisibility=hidden -mmacosx-version-min=13.0 \
    -dynamiclib overlap/resolution-overlap.c -o "$res/backend/pixflow_resolution_overlap.dylib"
codesign --force --sign - --timestamp=none "$res/backend/pixflow_resolution_overlap.dylib"
cp -f "$(go env GOPATH)/pkg/mod/github.com/egoist/mygo@v1.0.0-beta.12/LICENSE" "$res/MyGo-LICENSE"
cat > "$out/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleDevelopmentRegion</key><string>zh-Hans</string>
<key>CFBundleLocalizations</key><array><string>zh-Hans</string></array>
<key>CFBundleName</key><string>Codex PixFlow</string>
<key>CFBundleDisplayName</key><string>Codex PixFlow</string>
<key>CFBundleIconFile</key><string>ImageFlow</string>
<key>CFBundleExecutable</key><string>ImageFlow</string>
<key>CFBundleIdentifier</key><string>$identifier</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleVersion</key><string>$build</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
if [[ -f "$res/Assets.car" ]]; then
    plutil -insert CFBundleIconName -string ImageFlow "$out/Info.plist"
fi
codesign --force --sign - "$app"

codesign --verify --deep --strict "$app"
target="../dist/Codex PixFlow.app"
if [[ -e "$target" ]]; then
    previous=$(mktemp -d ../dist/.mac-previous.XXXXXX)
    mv "$target" "$previous/"
    if ! mv "$app" "$target"; then
        mv "$previous/Codex PixFlow.app" "$target"
        exit 1
    fi
    echo "Previous build retained in $previous"
else
    mv "$app" "$target"
fi
