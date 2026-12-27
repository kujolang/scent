import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import proof from "./proof.json" with { type: "json" };
import script from "./script.json" with { type: "json" };

assert.equal(proof.selected.length, 4);
assert.equal(proof.allRoles, 85);
assert.equal(proof.focusedTokens, 2942);
assert.equal(proof.broadTokens, 65473);
assert.equal(
  ((1 - proof.focusedTokens / proof.broadTokens) * 100).toFixed(1),
  "95.5",
);
assert(proof.selected.every((f) => !f.truncated));
const master = "Scent.mp4";
const probe = JSON.parse(
  execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_streams",
    "-of",
    "json",
    master,
  ]),
);
const [video, audio, sub] = probe.streams;
assert.deepEqual(
  [video.width, video.height, video.nb_frames, video.r_frame_rate],
  [1920, 1080, "1008", "24/1"],
);
assert.equal(Number(video.duration), 42);
assert.equal(Number(audio.duration), 42);
assert.equal(sub.codec_name, "mov_text");
const caps = execFileSync(
  "ffmpeg",
  ["-v", "error", "-i", master, "-map", "0:s:0", "-f", "srt", "-"],
  { encoding: "utf8" },
)
  .trim()
  .split(/\r?\n\r?\n/);
assert.equal(caps.length, 9);
assert.equal(script.cues.length, caps.length);
for (const [i, cap] of caps.entries()) {
  const [, time, ...lines] = cap.split(/\r?\n/);
  assert.equal(lines.join(" "), script.cues[i].text);
  const [start, end] = time
    .split(" --> ")
    .map((s) => Date.parse("1970-01-01T" + s.replace(",", ".") + "Z") / 1000);
  assert.equal(start, script.cues[i].start);
  assert(end > start && end <= script.cues[i].end);
}
execFileSync("ffmpeg", [
  "-xerror",
  "-v",
  "error",
  "-i",
  master,
  "-f",
  "null",
  "-",
]);
console.log(
  "Verified token comparison, 42-second export, 1,008 frames and nine embedded captions.",
);
