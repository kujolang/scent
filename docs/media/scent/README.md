# Scent · Give the agent the files it needs

[Watch the film](Scent.mp4) · [Transcript](transcript.txt) · [English captions](captions.srt) · [Try Scent](../../../README.md#quick-start)

## What changed in this review

We wanted to review the handoff from the VideoOps editor to the independent critic. [Kujo Agents at 76cf167](https://github.com/kujolang/kujo-agents/tree/76cf1679166e5a070e44b06981f95f20a0121d72) contains 85 role contracts. We compared sending every role against explicitly choosing the two involved in the handoff. Both inputs include the same task, VideoOps handoff rules and project instructions.

| Handoff | Files | Tokens |
| --- | ---: | ---: |
| All 85 role contracts and both guides | 87 | 65,473 |
| Editor, critic and both guides | 4 | 2,942 |

The focused input used **62,531 fewer tokens (95.5%)**. These are measured input sizes for one comparison. The broad input is a constructed baseline. Scent does not automatically infer that only two roles matter.

We ran Scent 1.1.1 with Kujo 1.11.0. We selected the two contracts and handoff guide with three explicit includes. Scent also selected AGENTS.md. The dry run and written pack agreed. None of the four files were truncated or redacted.

### What counts as the handoff

For each input we serialized the task and an array of file paths and contents as compact JSON and counted the entire string with js-tiktoken 1.0.21 using o200k_base. For the focused input the fields came from context.json. We left Scent's review metadata on disk. This projection is a consumer choice. The complete context.md measured 34,428 tokens in this run. Scent's separate 3,058-token estimate is a selection heuristic. Actual model costs depend on what you send.

This is the extraction used for the focused input.

```js
const files = pack.selected_files.map(({ path, content }) => ({ path, content }))
const handoff = JSON.stringify({ task: pack.task, files })
```

Inspect the manifest, omissions and redactions before sharing. Pattern matching cannot guarantee that a file is safe to send.

## Reproduce

From a clean checkout of the pinned Kujo Agents revision, preview the selection with the following flags. Replace the entrypoint path with your Scent checkout.

```sh
kujo run /path/to/scent/scent.kujo pack \
  --task "Review the handoff from video editor to critic" \
  --budget 8000 --max-files 4 \
  --include videoops/00-handoff-and-state.md \
  --include videoops/hyperframes-editor/AGENT.md \
  --include videoops/video-critic/AGENT.md \
  --format both --dry-run --json
```

To run both passes and count the handoffs, run `npm ci` and `bash measure.sh /path/to/kujo-agents > /tmp/scent-counts.json` from this directory. Use a local clone containing the pinned commit. Compare with [proof.json](proof.json). Temporary path names and timestamps can affect the full Markdown count. The script prints the private temporary directory containing the pack. Only the measurements and selected file metadata belong in this repository.

## Film source

Bloodshot a08a238 with Blood 0.0.23 renders the opening grid of 85 files and synchronized sound effects. The two highlighted positions follow the sorted paths in the pinned repository. To rebuild these assets, point BLOODSHOT at a configured checkout and run `bash bloodshot.sh`. Node Canvas composites the typography, diagrams and selected CLI fields with the Kujo mark and Departure Mono. The score is original Sound audio. ElevenLabs v4 Siren narrates all nine cues.

Use Node 26 and FFmpeg. Run `bash render.sh preview` to inspect the composition and `node narrate.mjs --plan` for the script. For a narrated render, copy script.json to voice.json and reuse cached takes. Generating missing takes with `node narrate.mjs --allow-tts` consumes ElevenLabs credits and requires authorization. Keep credentials and raw takes local. Move any previous Scent.mp4 aside before running `bash render.sh`.

The monochrome cut uses Kujo’s original K, Departure Mono and the site’s [dither hero](https://kujolang.ai/assets/images/ecosystem/scent-context-fragments.webp). The opener was graded from the original Bloodshot animation. Its source palette is also monochrome.
