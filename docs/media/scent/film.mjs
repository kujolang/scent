import { createCanvas, loadImage } from "@napi-rs/canvas";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { logo } from "./brand.mjs";
import proof from "./proof.json" with { type: "json" };
const canvas = createCanvas(1920, 1080),
  c = canvas.getContext("2d");
const bg = "#0c101e",
  fg = "#e9edff",
  blue = "#6986ff",
  lime = "#d2ff61",
  gray = "#a5afb9",
  dim = "#303b60";
const clamp = (x) => Math.max(0, Math.min(1, x)),
  ease = (x) => 1 - (1 - clamp(x)) ** 4;
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function txt(s, x, y, size, color = fg, align = "left") {
  c.font = size + "px 'Departure Mono'";
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  const width = c.measureText(s).width;
  if (
    (align === "left" && x + width > 1910) ||
    (align === "center" && width > 1880)
  )
    throw Error(s);
  c.fillText(s, x, y);
  return width;
}
function tag(s, y, color = lime) {
  const w = s.length * 21 + 44;
  box(108, y - 32, w, 64, color);
  txt(s, 130, y, 31, bg);
}
function header(label, color = lime) {
  logo(c, 110, 79, 48, true);
  txt("KUJO   /   SCENT", 183, 104, 30);
  txt(label, 1812, 104, 29, color, "right");
  box(108, 162, 1704, 2, dim);
}
const percent =
  ((1 - proof.focusedTokens / proof.broadTokens) * 100).toFixed(1) + "%";
const fmt = (n) => n.toLocaleString("en-US");
function type(s, x, y, sz, q, color = fg) {
  const count = Math.ceil(s.length * clamp(q));
  const w = txt(s.slice(0, count), x, y, sz, color);
  if (q < 1) box(x + w + 5, y - sz * 0.5, sz * 0.35, sz, color);
}
function doc(x, y, w, h, color) {
  box(x, y, w, h, color);
  box(x + w * 0.105, y + h * 0.08, w * 0.21, h * 0.14, bg);
  for (let i = 0; i < 6; i++)
    box(
      x + w * 0.105,
      y + h * (0.33 + i * 0.09),
      w * (i === 5 ? 0.43 : 0.79),
      h * 0.025,
      bg,
    );
}
function dotted(x, y, n, q) {
  for (let j = 0; j < n; j++) box(x + j * 18, y, 6, 6, j / n < q ? lime : dim);
}
const cuts = [8, 13, 18, 22.6, 27.8, 32.6, 37.5];
async function draw(i) {
  const t = i / 24;
  box(0, 0, 1920, 1080, bg);
  if (t < 8) {
    c.drawImage(await loadImage("frames/" + i + ".png"), 0, 0);
    header("KUJO AGENTS   /   ONE REVIEW");
    if (t < 3.5) {
      tag("ROLE CONTRACTS", 295, fg);
      txt(t < 2.2 ? "85" : "02", 88, 560, 352, t < 2.2 ? fg : lime);
      txt(t < 2.2 ? "in the repo" : "needed for this task", 110, 862, 63);
    } else {
      tag("FOCUSED HANDOFF", 286);
      txt(percent, 88, 501 + 38 * (1 - ease((t - 3.5) * 3)), 230, lime);
      txt("fewer tokens", 108, 727, 85);
      txt("85 roles vs. 2, same guides", 110, 881, 40, fg);
      txt("Selected JSON   /   o200k_base", 110, 960, 32, gray);
      if (t > 4.05) {
        txt("EDITOR", 1265, 817, 34, lime, "center");
        txt("CRITIC", 1603, 817, 34, lime, "center");
      }
    }
  } else if (t < 13) {
    const q = t - 8;
    header("LOCAL CONTEXT PACKS   /   v1.1.1");
    txt("Scent", 92, 316, 182);
    txt("Review the handoff.", 110, 516, 70);
    const k = ease((q - 0.45) / 1.6);
    dotted(690, 764, 31, k);
    const p = clamp((q - 1.05) / 2.2);
    for (let j = 2; j >= 0; j--)
      doc(
        682 + 490 * (1 - (1 - p) ** 3) - 9 * j,
        702 - 100 * Math.sin(p * Math.PI) - 6 * j,
        76,
        103,
        j ? blue : lime,
      );
    for (let j = 0; j < 2; j++) {
      const x = j ? 1300 : 110;
      box(x, 675, 510, 167, dim);
      box(x + 3, 678, 504, 161, bg);
      box(x + 32, 717, 17, 17, j && p < 0.98 ? blue : lime);
      txt(j ? "Video Critic" : "Video Editor", x + 76, 758, 49);
    }
    txt("DRAFT READY", 110, 918, 31, gray);
    txt("INDEPENDENT REVIEW", 1300, 918, 31, gray);
  } else if (t < 18) {
    const q = t - 13;
    header("TWO ROLES   /   TWO GUIDES");
    txt("Choose the files that matter.", 103, 278, 76);
    const rows = [
      ["Editor", "videoops/hyperframes-editor/AGENT.md"],
      ["Critic", "videoops/video-critic/AGENT.md"],
      ["Rules", "videoops/00-handoff-and-state.md"],
      ["Project", "AGENTS.md"],
    ];
    rows.forEach(([label, path], j) => {
      const k = ease((q - [0.1, 0.53, 1.15, 2.66][j]) * 2.35);
      if (!k) return;
      const y = 463 + j * 138;
      doc(114, y - 36, 49, 67, j === 3 ? lime : blue);
      txt(label, 206, y, 44, j === 3 ? lime : fg);
      txt(path.slice(0, Math.ceil(path.length * k)), 527, y, 43, fg);
      box(110, y + 68, 1690 * k, 2, dim);
    });
  } else if (t < 22.6) {
    const q = t - 18;
    header("PREVIEW   /   CLI FLAGS");
    txt("Check before writing.", 103, 279, 86);
    type("scent pack", 110, 477, 72, q * 2);
    if (q > 0.48)
      type("--dry-run --json", 110, 608, 72, (q - 0.48) * 1.85, lime);
    if (q > 1.2) type("--max-files 4", 110, 739, 72, (q - 1.2) * 2, lime);
    for (let j = 0; j < 4; j++) {
      const u = ease((q - 0.4 - j * 0.27) * 1.55);
      if (!u) continue;
      doc(1232 + j * 126, 560 - 60 * u, 99, 135, j === 3 ? lime : blue);
    }
    txt("4 selected", 1232, 738, 53);
    txt("Use with --task and --include", 110, 911, 38, gray);
    txt("No pack written", 1232, 838, 42, gray);
  } else if (t < 27.8) {
    const q = t - 22.6;
    header("DRY RUN   /   SELECTED FIELDS");
    tag("SELECTION DETAILS", 288);
    txt("videoops/video-critic/AGENT.md", 107, 449, 67);
    const rows = [
      ["reason", proof.selected[2].reason],
      ["score", String(proof.selected[2].score)],
      ["truncated", String(proof.selected[2].truncated)],
    ];
    rows.forEach(([key, val], j) => {
      const v = ease((q - 0.3 - j * 0.83) * 1.6);
      if (v === 0) return;
      const y = 618 + j * 129;
      box(110, y - 64, 1690 * v, 2, dim);
      txt(key, 110, y, 46, gray);
      txt(
        val.slice(0, Math.ceil(val.length * v)),
        505,
        y,
        j ? 53 : 41,
        j === 2 ? lime : fg,
      );
    });
  } else if (t < 32.6) {
    const q = t - 27.8;
    header("TASK + PATHS + CONTENTS   /   o200k_base");
    txt("Same review. Smaller handoff.", 106, 281, 78);
    const rows = [
      ["All 85 roles + both guides", proof.broadTokens],
      ["2 roles + both guides", proof.focusedTokens],
    ];
    rows.forEach(([name, num], j) => {
      const y = 466 + j * 228,
        k = ease((q - 0.68 * j) * 1.25);
      txt(name, 110, y, 50);
      txt(fmt(num) + " tokens", 1804, y, 55, j ? lime : fg, "right");
      box(110, y + 62, 1694, 58, dim);
      box(
        110,
        y + 62,
        ((1694 * num) / proof.broadTokens) * k,
        58,
        j ? lime : blue,
      );
    });
    txt(
      "Task + selected files only. Full Markdown · " +
        fmt(proof.fullMarkdownTokens) +
        " tokens.",
      110,
      938,
      34,
      gray,
    );
  } else if (t < 37.5) {
    const q = t - 32.6;
    header("LOCAL ARTIFACTS   /   6 FILES");
    txt("Keep the evidence.", 106, 274, 94);
    for (const [j, s] of [
      "context.md",
      "context.json",
      "manifest.json",
      "files.json",
      "redactions.json",
      "metadata.json",
    ].entries()) {
      const v = ease((q - 0.13 * j) * 2.8);
      if (!v) continue;
      const y = 454 + j * 84;
      box(113, y - 15, 30, 30, j === 2 || j === 4 ? lime : blue);
      txt(s.slice(0, Math.ceil(v * s.length)), 181, y, 46);
    }
    if (q > 0.65) {
      dotted(703, 624, 18, ease((q - 0.65) * 1.4));
      txt("Inspect omissions.", 1072, 620, 51, lime);
    }
    if (q > 1.75) {
      dotted(703, 793, 18, ease((q - 1.75) * 1.4));
      txt("Check redactions.", 1072, 789, 51, lime);
    }
  } else {
    const q = t - 37.5;
    logo(c, 614, 275 + 32 * (1 - ease(q * 2)), 183, true);
    txt("Scent", 846, 360, 158);
    txt("github.com/kujolang/scent", 960, 623, 59, lime, "center");
    dotted(681, 750, 32, ease(q * 0.8));
    txt("BUILT WITH KUJO", 960, 847, 34, fg, "center");
  }
  for (const cut of cuts) {
    const p = (t - cut) * 5 + 0.5;
    if (p <= 0 || p >= 1) continue;
    for (let j = 0; j < 16; j++) {
      const k = clamp((p - j * 0.009) * 1.17);
      box(
        120 * j,
        1080 * clamp(k * 2 - 1),
        121,
        1080 * (1 - Math.abs(2 * k - 1)),
        dim,
      );
    }
  }
}
if (process.argv.includes("--preview")) {
  for (const i of [36, 54, 127, 263, 410, 510, 630, 752, 856, 969]) {
    if (i < 192 && process.argv.includes("--later")) continue;
    await draw(i);
    writeFileSync(
      "preview" + String(i).padStart(4, "0") + ".png",
      canvas.toBuffer("image/png"),
    );
  }
} else
  for (let i = 0; i < 1008; i++) {
    await draw(i);
    if (!process.stdout.write(Buffer.from(canvas.data())))
      await once(process.stdout, "drain");
  }
