#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -x "dist/Codex PixFlow.app"/Contents/MacOS/ImageFlow ]; then
    bash native/build.sh
fi
open "dist/Codex PixFlow.app"
