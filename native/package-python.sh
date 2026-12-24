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
fetch "$python" d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8 \
    'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-aarch64-apple-darwin-install_only_stripped.tar.gz'
tar -xzf "$cache/$python" -C "$tmp"
python_root="$tmp/python"
stdlib="$python_root/lib/python3.13"
# Retain the self-contained interpreter, libraries, stdlib and upstream licenses.
# Only third-party build tooling is excluded from the private runtime.
find "$stdlib/site-packages" -mindepth 1 -maxdepth 1 ! -name README.txt -exec rm -rf {} +
rm -f "$python_root/bin"/pip{,3,3.13}
"$python_root/bin/python3" -ISB -c 'import ssl,sqlite3,ctypes,zlib,sys; assert sys.version_info[:3]==(3,13,18)'

# Release builds may be copied from another user; remove build umask restrictions.
chmod -R a+rX "$python_root"
find "$python_root" -type f \( -name 'python3.13' -o -name '*.dylib' -o -name '*.so' \) -print0 |
    while IFS= read -r -d '' binary; do
        codesign --force --sign - --timestamp=none "$binary"
    done
rm -rf "$dest"
mv "$python_root" "$dest"
