#!/bin/bash
# Build a local release only. No publishing, installation or changes to the checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo "请在 Apple 芯片 Mac 上运行"; exit 1; }
for tool in git swift go node python3 hdiutil osascript codesign; do
    command -v "$tool" >/dev/null || { echo "缺少构建工具 $tool"; exit 1; }
done
[[ -z $(git status --porcelain --untracked-files=no) ]] || { echo "请先提交已审阅的源码改动，再打包。"; exit 1; }
[[ -f "$HOME/Library/Application Support/Codex PixFlow Signing/ed25519.key" ]] || { echo "本机缺少 Mac 更新签名密钥"; exit 1; }
unset PIXF_CANDIDATE PIXF_RUNTIME_SEED_APP
base="$PWD/dist/mac-release"
cache="$PWD/dist/.python-downloads"
mkdir -p "$base" "$cache"
# Run Xcode asset compilation outside privacy-protected Desktop folders.
work=$(mktemp -d "${TMPDIR:-/tmp}/PixFlowBuild.XXXXXX")
src="$work/source"
result=$(mktemp -d "$base/.result-XXXXXX")
commit=$(git rev-parse HEAD)
cleanup() {
    if [[ -f "$src/.git" ]]; then git worktree remove --force "$src" || return; fi
    rm -rf "$work" "$result"
}
trap cleanup EXIT
echo "1/4  准备独立构建目录"
git worktree add --quiet --detach "$src" "$commit"
mkdir -p "$src/dist" "$result"
ln -s "$cache" "$src/dist/.python-downloads"
(
    cd "$src"
    version=$(cat VERSION)
    build=$(cat BUILD)
    name="Codex-PixFlow-$version-darwin-arm64"
    echo "2/4  编译 Mac $version ($build)，核对内置资源"
    bash native/build.sh
    app="dist/Codex PixFlow.app"
    codesign --verify --deep --strict "$app"
    [[ $(plutil -extract CFBundleVersion raw "$app/Contents/Info.plist") == "$build" ]]
    [[ $(plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist") == local.imageflow.native ]]
    [[ $(lipo -archs "$app/Contents/MacOS/ImageFlow") == arm64 ]]
    echo "3/4  签名并验证在线更新包"
    (cd native && swift release.swift)
    (cd dist && shasum -a 256 "$name.tar.gz" > SHA256SUMS.txt)
    echo "4/4  制作 DMG，验证挂载和拖拽安装结果"
    bash native/mac-dmg.sh
    cp "dist/$name.tar.gz" "dist/$name.dmg" "dist/$name.dmg.sha256" dist/{SHA256SUMS.txt,update-darwin-arm64.json} "$result/"
    cp -R dist/mac-resources "$result/resources"
    mv "$app" "$result/"
    (cd "$result" && shasum -a 256 -c SHA256SUMS.txt "$name.dmg.sha256")
)
dest="$base/$(cat "$src/VERSION")-${commit:0:7}-$(date +%Y%m%d-%H%M%S)"
[[ ! -e "$dest" ]]
mv "$result" "$dest"
printf 'Mac 本地打包完成，未上传或安装。\n%s\n' "$dest"
if [[ -t 1 ]]; then open "$dest"; fi
