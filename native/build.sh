#!/bin/bash
set -eu
cd "$(dirname "$0")"
app="../Codex PixFlow.app"
out="$app/Contents"
res="$out/Resources"
mkdir -p "$res" "$out/MacOS"
swiftc -O depth/main.swift -o "$out/MacOS/PixDepth"
codesign --force --sign - "$out/MacOS/PixDepth"
rm -rf "$res/Depth.mlmodelc"
"$out/MacOS/PixDepth" --compile DepthAnythingV2SmallF16.mlpackage "$res/Depth.mlmodelc"
cp Depth-LICENSE.txt "$res/"
export GOTOOLCHAIN=go1.27.5 GOSUMDB=sum.golang.org
go build -trimpath -o "$out/MacOS/ImageFlow" .
cp ../psd.js ../psd-writer.js ../PSD-LICENSE.md ../studio.py ../studio.css ../studio.js ../generation.py ../pricing.py ../ui_layout.py ../server.py ../index.html ../app.js ../gallery.js ../Gallery-LICENSE.md ../presets.js ../style.css ../basecoat.min.css ../basecoat.min.js ../basecoat-select.min.js ../Basecoat-LICENSE.md ../sample.png ImageFlow.icns "$res/"
rm -f "$res/cleanup.py"
mkdir -p "$res/native/brand"
cp brand/*.svg "$res/native/brand/"
cp -R ../styles "$res/"
cp ../README.md "$res/"
cp -f "$(go env GOPATH)/pkg/mod/github.com/egoist/mygo@v1.0.0-beta.12/LICENSE" "$res/MyGo-LICENSE"
cat > "$out/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleDevelopmentRegion</key><string>zh-Hans</string>
<key>CFBundleLocalizations</key><array><string>zh-Hans</string></array>
<key>CFBundleName</key><string>Codex PixFlow</string>
<key>CFBundleDisplayName</key><string>Codex PixFlow</string>
<key>CFBundleIconFile</key><string>ImageFlow.icns</string>
<key>CFBundleExecutable</key><string>ImageFlow</string>
<key>CFBundleIdentifier</key><string>local.imageflow.native</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.3</string>
<key>CFBundleVersion</key><string>3</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
codesign --force --sign - "$app"
