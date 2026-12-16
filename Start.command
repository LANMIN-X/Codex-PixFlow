#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -x "Codex PixFlow.app"/Contents/MacOS/ImageFlow ]; then
    bash native/build.sh
fi
open "Codex PixFlow.app"
