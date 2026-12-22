#!/bin/bash
# Build-time only. Do not install packages or download anything at app launch.
set -euo pipefail

dest=$1
cache=$2
mkdir -p "$cache"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

fetch() {
    local name=$1 sha=$2 url=$3
    if [[ ! -f "$cache/$name" ]] || ! printf '%s  %s\n' "$sha" "$cache/$name" | shasum -a 256 -c --status; then
        curl --proto '=https' --proto-redir '=https' --retry 2 --max-time 120 -fsSLo "$tmp/$name" "$url"
        printf '%s  %s\n' "$sha" "$tmp/$name" | shasum -a 256 -c -
        mv -f "$tmp/$name" "$cache/$name"
    fi
}

python='cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz'
wheel='pillow-13.0.0-cp313-cp313-macosx_11_0_arm64.whl'
# Digests from the Astral GitHub asset and the PyPI release metadata, respectively.
fetch "$python" d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8 \
    'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-aarch64-apple-darwin-install_only_stripped.tar.gz'
fetch "$wheel" f11a3c1358bb3c68012a7b1f41b223c3db9f7bfde90b481df028cfe1c3363313 \
    "https://files.pythonhosted.org/packages/98/c8/ccede3dcc4f274b80fb49199eed1ef34ba05566c8b71976b9d1f111da2e3/$wheel"

tar -xzf "$cache/$python" -C "$tmp"
python_root="$tmp/python"
stdlib="$python_root/lib/python3.13"
"$python_root/bin/python3" -I -B -m pip --isolated --disable-pip-version-check install \
    --no-index --no-deps --no-compile "$cache/$wheel"
# pip is only a build tool; the shipped runtime is never asked to install packages.
rm -rf "$stdlib/ensurepip" "$stdlib/site-packages/pip" "$stdlib/site-packages"/pip-*.dist-info
rm -f "$python_root/bin"/pip{,3,3.13}
"$python_root/bin/python3" -I -B -c 'import platform, sys; from PIL import Image, features; assert platform.machine()=="arm64" and sys.version_info[:3]==(3,13,18) and Image.__version__=="13.0.0" and features.check("webp")'
test -f "$stdlib/site-packages/pillow-13.0.0.dist-info/licenses/LICENSE"

# Release builds may be copied from another user; remove build umask restrictions.
chmod -R a+rX "$python_root"
find "$python_root" -type f \( -name 'python3.13' -o -name '*.dylib' -o -name '*.so' \) -print0 |
    while IFS= read -r -d '' binary; do
        codesign --force --sign - --timestamp=none "$binary"
    done
rm -rf "$dest"
mv "$python_root" "$dest"
