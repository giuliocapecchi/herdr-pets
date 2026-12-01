// Renders the README art from the real sprite code: node tools/render-docs.mjs
// Still pictures are SVG; the ones with working or needs-you pets are GIFs, which need ImageMagick's `convert`.
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SPECIES, RARITIES, HATS, EYES, compose } from "../mods/pets/sprites.js";
import { toRuns } from "../mods/pets/runs.js";
import { SHINY_ODDS } from "../mods/pets/roll.js";

const BG = "#161a23", INK = "#c9d1e0", DIM = "#8a93a6";
// Same rhythm as sprite-view.js: each moving pose shows each of its two frames for half its period.
const PERIOD = { work: 800, blocked: 700 };
let now = 0;
const frameOf = (pose) => PERIOD[pose] ? Math.floor(now / (PERIOD[pose] / 2)) % 2 : 0;
const rects = (pet, pose, x, y, s) => {
  const { grid, dy } = compose(pet, pose, frameOf(pose));
  return toRuns(grid).map(({ x: rx, y: ry, w, c }) => {
    const fill = c.length === 9 ? `fill="${c.slice(0, 7)}" fill-opacity="${(parseInt(c.slice(7), 16) / 255).toFixed(3)}"` : `fill="${c}"`;
    return `<rect x="${x + rx * s}" y="${y + (ry + dy) * s}" width="${w * s}" height="${s}" ${fill}/>`;
  }).join("");
};
const label = (text, x, y, color = DIM, size = 12) => `<text x="${x}" y="${y}" fill="${color}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${size}" text-anchor="middle">${text}</text>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges"><rect width="${w}" height="${h}" rx="12" fill="${BG}"/>${body}</svg>\n`;
const base = { eyes: "dot", hat: null, shiny: false };

// One full cycle of every moving pose, a GIF frame at each swap, rendered at 2x for sharp text.
function gif(name, draw) {
  const half = Object.values(PERIOD).map((p) => p / 2), cycle = Object.values(PERIOD).reduce((a, b) => a * b / gcd(a, b));
  const swaps = [...new Set(half.flatMap((h) => Array.from({ length: cycle / h }, (_, i) => i * h)))].sort((a, b) => a - b);
  const dir = mkdtempSync(join(tmpdir(), "pets-gif-")), args = ["-dispose", "background"];
  swaps.forEach((t, i) => {
    now = t;
    const file = join(dir, `${i}.svg`);
    writeFileSync(file, draw());
    args.push("-delay", String(((swaps[i + 1] ?? cycle) - t) / 10), "-density", "192", "-background", "none", file);
  });
  now = 0;
  try {
    execFileSync("convert", [...args, "-loop", "0", "-layers", "Optimize", `docs/${name}.gif`]);
  } finally {
    rmSync(dir, { recursive: true });
  }
}
function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// Cover: all 18 species, a mix of rarities, hats and poses.
{
  const poses = ["work", "idle", "done", "blocked", "work", "idle"], hats = [null, "crown", "tophat", "propeller", "halo", "wizard", "beanie", "tinyduck"];
  const rar = ["common", "uncommon", "rare", "epic", "legendary", "common"], eyes = ["dot", "star", "round", "ring", "swirl", "dot"];
  gif("bestiary", () => { let b = "", S = 4, cell = 120;
  SPECIES.forEach((sp, i) => {
    const x = 20 + (i % 6) * cell, y = 16 + Math.floor(i / 6) * 132;
    const r = rar[i % 6];
    b += rects({ species: sp.id, rarity: r, eyes: eyes[i % 6], hat: r === "common" ? null : hats[i % 8], shiny: i === 11 }, poses[i % 6], x + 12, y, S);
    b += label(sp.name, x + 60, y + 112, INK);
  });
  return svg(20 * 2 + 6 * cell, 16 + 3 * 132, b); });
}
// Rarities: one species through the five grades, plus a shiny.
{
  const hat = { common: null, uncommon: "beanie", rare: "tophat", epic: "wizard", legendary: "crown" };
  let b = "", cell = 120;
  [...RARITIES.map((r) => [r, false]), [RARITIES[4], true]].forEach(([r, shiny], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "capybara", rarity: r.id, hat: hat[r.id], shiny }, "idle", x + 12, 16, 4);
    b += label(`${r.name}${shiny ? " shiny" : ""}`, x + 60, 128, r.color);
    b += label(shiny ? `${SHINY_ODDS * 100}% of any` : `${r.weight}%`, x + 60, 146);
  });
  writeFileSync("docs/rarities.svg", svg(40 + 6 * cell, 160, b));
}
// Poses: what each agent status looks like.
{
  const poses = [["work", "working"], ["blocked", "needs you"], ["done", "done"], ["idle", "idle (asleep)"]];
  gif("poses", () => { let b = "", cell = 130;
  poses.forEach(([pose, name], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "dragon", rarity: "rare", eyes: "star", hat: "propeller" }, pose, x + 17, 16, 4);
    b += label(name, x + 65, 130, INK);
  });
  return svg(40 + 4 * cell, 146, b); });
}
// Hats: a cat in each of the seven.
{
  gif("hats", () => { let b = "", cell = 110;
  Object.entries(HATS).forEach(([id, h], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "cat", rarity: "rare", hat: id }, "work", x + 7, 16, 4);
    b += label(h.name, x + 55, 128, INK);
  });
  return svg(40 + 7 * cell, 144, b); });
}
// Eyes: a blob with each of the six.
{
  gif("eyes", () => { let b = "", cell = 110;
  Object.entries(EYES).forEach(([id, e], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "blob", rarity: "uncommon", eyes: id }, "work", x + 7, 16, 4);
    b += label(`${e.glyph} ${e.name}`, x + 55, 128, INK);
  });
  return svg(40 + 6 * cell, 144, b); });
}
// Header strip: a row of pets, no frame, for the top of the README.
{
  const cast = [["duck", "common", null, "work"], ["cat", "uncommon", "beanie", "idle"], ["dragon", "legendary", "crown", "done"], ["axolotl", "rare", "propeller", "work"],
    ["ghost", "epic", "halo", "blocked"], ["capybara", "uncommon", "tophat", "idle"], ["robot", "rare", "wizard", "work"], ["octopus", "legendary", "tinyduck", "done"]];
  gif("header", () => {
    let b = "";
    cast.forEach(([species, rarity, hat, pose], i) => { b += rects({ species, rarity, hat, eyes: "dot", shiny: false }, pose, 8 + i * 80, 4, 3); });
    return svg(16 + cast.length * 80, 80, b);
  });
}
console.log("wrote docs/rarities.svg and docs/*.gif");
