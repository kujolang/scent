#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
root="$PWD"
scent="$PWD/../../../scent.kujo"
src="${1:-../../../../kujo-agents}"
work=$(mktemp -d /tmp/scent-film.XXXXXX)
echo "$work" >&2
git clone -q --local --no-checkout "$src" "$work/kujo-agents"
cd "$work/kujo-agents"
git checkout --quiet --detach 76cf1679166e5a070e44b06981f95f20a0121d72
args=(--task "Review the handoff from video editor to critic" --budget 8000 --max-files 4 --include videoops/00-handoff-and-state.md --include videoops/hyperframes-editor/AGENT.md --include videoops/video-critic/AGENT.md --format both --out "$work/pack" --json)
kujo run "$scent" pack "${args[@]}" --dry-run > "$work/preview.json"
kujo run "$scent" pack "${args[@]}" > "$work/result.json"
git ls-files '*/AGENT.md' > "$work/roles"
cd "$root"
node measure.mjs "$work"
