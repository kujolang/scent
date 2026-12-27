#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
cp ../Scent.mp4 public/Scent.mp4
ffmpeg -v error -y -ss 5 -i ../Scent.mp4 -frames:v 1 -q:v 2 public/poster.jpg
ffmpeg -v error -y -i ../captions.srt public/captions.vtt
npx --yes wrangler@4.177.0 deploy
