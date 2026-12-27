#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${BLOODSHOT:?Set BLOODSHOT to a configured Bloodshot source checkout}"
cp scent.blood "$BLOODSHOT/src/examples/flagship/"
(cd "$BLOODSHOT" && ./scripts/bloodshot verify scent && ./scripts/bloodshot render scent target/scent.mp4 --no-audio)
cp "$BLOODSHOT/target/scent.mp4" trace.mp4
ffmpeg -v error -y -i "$BLOODSHOT/target/scent.wav" -c:a flac trace.flac
