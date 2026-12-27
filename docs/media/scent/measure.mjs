import fs from "node:fs";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
const read = (p) => fs.readFileSync(process.argv[2] + "/" + p, "utf8");
const data = JSON.parse(read("pack/context.json"));
const preview = JSON.parse(read("preview.json"));
const roles = read("roles").trim().split("\n");
assert.equal(roles[53], "videoops/hyperframes-editor/AGENT.md");
assert.equal(roles[56], "videoops/video-critic/AGENT.md");
const files = data.selected_files.map(({ path, content }) => ({
  path,
  content,
}));
const extras = files.filter((f) => !roles.includes(f.path));
assert.equal(files.length, 4);
assert.equal(roles.length, 85);
assert.equal(extras.length, 2);
assert.deepEqual(
  files.map((f) => f.path),
  preview.selected_files.map((f) => f.path),
);
assert(
  data.selected_files.every(
    (f) => !f.truncated && f.content === read("kujo-agents/" + f.path),
  ),
);
assert.deepEqual(JSON.parse(read("pack/redactions.json")), []);
const enc = getEncoding("o200k_base");
const count = (files) =>
  enc.encode(JSON.stringify({ task: data.task, files })).length;
const all = roles
  .map((path) => ({ path, content: read("kujo-agents/" + path) }))
  .concat(extras);
console.log(
  JSON.stringify(
    {
      revision: data.git.git_commit ?? "76cf167",
      task: data.task,
      encoding: "o200k_base",
      allRoles: roles.length,
      broadTokens: count(all),
      focusedTokens: count(files),
      fullMarkdownTokens: enc.encode(read("pack/context.md")).length,
      selected: preview.selected_files,
      estimated: preview.estimated_tokens,
    },
    null,
    2,
  ),
);
