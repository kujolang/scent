import { createCanvas, loadImage } from "@napi-rs/canvas";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { logo } from "./brand.mjs";
import proof from "./proof.json" with { type: "json" };
const hero = await loadImage("hero.webp");
const canvas = createCanvas(1920, 1080),
  c = canvas.getContext("2d");
const bg = "#fff",
  fg = "#000",
  gray = "#444",
  dim = "#ccc";
const clamp = (x) => Math.max(0, Math.min(1, x)),
  ease = (x) => 1 - (1 - clamp(x)) ** 4;
// The website artwork stays still as the ink appears from right to left.
const print = createCanvas(1920, 1080);
const ctx = print.getContext("2d");
ctx.drawImage(hero, 0, 0, 1920, 1080);
const dots = ctx.getImageData(0, 0, 1920, 1080);
const buckets = Array.from({ length: 30 }, () => []);
for (let i = 0; i < dots.data.length; i += 4) {
  const x = (i / 4) % 1920,
    y = Math.floor(i / 7680);
  const noise = (Math.imul(i, 2654435761) >>> 0) / 4294967296;
  const ink = dots.data[i] < 150 && x > 900 + noise * 155;
  dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = ink ? 0 : 255;
  dots.data[i + 3] = 0;
  if (ink)
    buckets[
      Math.floor(
        29 *
          clamp((1920 - x) / 1350 + noise * 0.19 + 0.035 * Math.sin(y * 0.025)),
      )
    ].push(i);
}
let shown = 0;
function artwork(q) {
  const amount = Math.round(30 * clamp(q * 1.15));
  if (amount !== shown) {
    for (let k = Math.min(shown, amount); k < Math.max(shown, amount); k++)
      for (const offset of buckets[k])
        dots.data[offset + 3] = amount > shown ? 255 : 0;
    ctx.putImageData(dots, 0, 0);
    shown = amount;
  }
  c.drawImage(print, 0, 0);
}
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
function tag(s, y, color = fg) {
  const w = s.length * 21 + 44;
  box(108, y - 32, w, 64, color);
  txt(s, 130, y, 31, bg);
}
function header(label, color = fg) {
  logo(c, 110, 79, 48);
  txt("KUJO   /   SCENT", 183, 104, 30);
  txt(label, 1812, 104, 29, color, "right");
  box(108, 162, 1704, 2, fg);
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
  for (let j = 0; j < n; j++) box(x + j * 18, y, 6, 6, j / n < q ? fg : dim);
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
      txt(t < 2.2 ? "85" : "02", 88, 560, 352, fg);
      txt(t < 2.2 ? "in the repo" : "needed for this task", 110, 862, 63);
    } else {
      tag("FOCUSED HANDOFF", 286);
      txt(percent, 88, 501 + 38 * (1 - ease((t - 3.5) * 3)), 230, fg);
      txt("fewer tokens", 108, 727, 85);
      txt("85 roles vs. 2, same guides", 110, 881, 40, fg);
      txt("Selected JSON   /   o200k_base", 110, 960, 32, gray);
      if (t > 4.05) {
        txt("EDITOR", 1265, 817, 34, fg, "center");
        txt("CRITIC", 1603, 817, 34, fg, "center");
      }
    }
  } else if (t < 13) {
    const q = t - 8;
    artwork(q);
    tag("KUJO   /   LOCAL CONTEXT PACKS", 201);
    txt("Scent", 92, 380 + 42 * (1 - ease(q * 2)), 198);
    txt("Review the handoff.", 110, 558, 62);
    const p = clamp((q - 0.7) / 2.7);
    dotted(143, 744, 39, p);
    for (let j = 2; j >= 0; j--)
      doc(
        145 + 600 * (1 - (1 - p) ** 3) - j * 9,
        691 - 61 * Math.sin(Math.PI * p) - j * 5,
        79,
        105,
        j ? gray : fg,
      );
    txt("Video Editor", 110, 886, 40);
    txt("Video Critic", 875, 886, 40, fg, "right");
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
      doc(114, y - 36, 49, 67, j === 3 ? fg : gray);
      txt(label, 206, y, 44, fg);
      txt(path.slice(0, Math.ceil(path.length * k)), 527, y, 43, fg);
      box(110, y + 68, 1690 * k, 2, dim);
    });
  } else if (t < 22.6) {
    const q = t - 18;
    header("PREVIEW   /   CLI FLAGS");
    txt("Check before writing.", 103, 279, 86);
    type("scent pack", 110, 477, 72, q * 2);
    if (q > 0.48) type("--dry-run --json", 110, 608, 72, (q - 0.48) * 1.85, fg);
    if (q > 1.2) type("--max-files 4", 110, 739, 72, (q - 1.2) * 2, fg);
    for (let j = 0; j < 4; j++) {
      const u = ease((q - 0.4 - j * 0.27) * 1.55);
      if (!u) continue;
      doc(1232 + j * 126, 560 - 60 * u, 99, 135, j === 3 ? fg : gray);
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
      txt(val.slice(0, Math.ceil(val.length * v)), 505, y, j ? 53 : 41, fg);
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
      txt(fmt(num) + " tokens", 1804, y, 55, fg, "right");
      box(110, y + 62, 1694, 58, dim);
      box(
        110,
        y + 62,
        ((1694 * num) / proof.broadTokens) * k,
        58,
        j ? fg : gray,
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
      box(113, y - 15, 30, 30, j === 2 || j === 4 ? fg : gray);
      txt(s.slice(0, Math.ceil(v * s.length)), 181, y, 46);
    }
    if (q > 0.65) {
      dotted(703, 624, 18, ease((q - 0.65) * 1.4));
      txt("Inspect omissions.", 1072, 620, 51, fg);
    }
    if (q > 1.75) {
      dotted(703, 793, 18, ease((q - 1.75) * 1.4));
      txt("Check redactions.", 1072, 789, 51, fg);
    }
  } else {
    const q = t - 37.5;
    artwork(q);
    logo(c, 110, 356, 158);
    txt("Scent", 312, 430, 142);
    box(110, 615, 790 * ease(q * 2.4), 98, fg);
    if (q > 0.34) txt("github.com/kujolang/scent", 505, 664, 44, bg, "center");
    txt("BUILT WITH KUJO", 110, 822, 37);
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
        fg,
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
