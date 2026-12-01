// Renders the README art from the real sprite code: node tools/render-docs.mjs
import { writeFileSync } from "node:fs";
import { SPECIES, RARITIES, HATS, EYES, compose } from "../mods/pets/sprites.js";
import { toRuns } from "../mods/pets/runs.js";

const BG = "#161a23", INK = "#c9d1e0", DIM = "#8a93a6";
const rects = (pet, pose, x, y, s) => {
  const { grid, dy } = compose(pet, pose, 0);
  return toRuns(grid).map(({ x: rx, y: ry, w, c }) => {
    const fill = c.length === 9 ? `fill="${c.slice(0, 7)}" fill-opacity="${(parseInt(c.slice(7), 16) / 255).toFixed(3)}"` : `fill="${c}"`;
    return `<rect x="${x + rx * s}" y="${y + (ry + dy) * s}" width="${w * s}" height="${s}" ${fill}/>`;
  }).join("");
};
const label = (text, x, y, color = DIM, size = 12) => `<text x="${x}" y="${y}" fill="${color}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${size}" text-anchor="middle">${text}</text>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges"><rect width="${w}" height="${h}" rx="12" fill="${BG}"/>${body}</svg>\n`;
const base = { eyes: "dot", hat: null, shiny: false };

// Cover: all 18 species, a mix of rarities, hats and poses.
{
  const poses = ["work", "idle", "done", "blocked", "work", "idle"], hats = [null, "crown", "tophat", "propeller", "halo", "wizard", "beanie", "tinyduck"];
  const rar = ["common", "uncommon", "rare", "epic", "legendary", "common"], eyes = ["dot", "star", "round", "ring", "swirl", "dot"];
  let b = "", S = 4, cell = 120;
  SPECIES.forEach((sp, i) => {
    const x = 20 + (i % 6) * cell, y = 16 + Math.floor(i / 6) * 132;
    const r = rar[i % 6];
    b += rects({ species: sp.id, rarity: r, eyes: eyes[i % 6], hat: r === "common" ? null : hats[i % 8], shiny: i === 11 }, poses[i % 6], x + 12, y, S);
    b += label(sp.name, x + 60, y + 112, INK);
  });
  writeFileSync("docs/bestiary.svg", svg(20 * 2 + 6 * cell, 16 + 3 * 132, b));
}
// Rarities: one species through the five grades, plus a shiny.
{
  const hat = { common: null, uncommon: "beanie", rare: "tophat", epic: "wizard", legendary: "crown" };
  let b = "", cell = 120;
  [...RARITIES.map((r) => [r, false]), [RARITIES[4], true]].forEach(([r, shiny], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "capybara", rarity: r.id, hat: hat[r.id], shiny }, "idle", x + 12, 16, 4);
    b += label(`${r.name}${shiny ? " shiny" : ""}`, x + 60, 128, r.color);
    b += label(shiny ? "1% of any" : `${r.weight}%`, x + 60, 146);
  });
  writeFileSync("docs/rarities.svg", svg(40 + 6 * cell, 160, b));
}
// Poses: what each agent status looks like.
{
  const poses = [["work", "working"], ["blocked", "needs you"], ["done", "done"], ["idle", "idle (asleep)"]];
  let b = "", cell = 130;
  poses.forEach(([pose, name], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "dragon", rarity: "rare", eyes: "star", hat: "propeller" }, pose, x + 17, 16, 4);
    b += label(name, x + 65, 130, INK);
  });
  writeFileSync("docs/poses.svg", svg(40 + 4 * cell, 146, b));
}
// Hats: a cat in each of the seven.
{
  let b = "", cell = 110;
  Object.entries(HATS).forEach(([id, h], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "cat", rarity: "rare", hat: id }, "work", x + 7, 16, 4);
    b += label(h.name, x + 55, 128, INK);
  });
  writeFileSync("docs/hats.svg", svg(40 + 7 * cell, 144, b));
}
// Eyes: a blob with each of the six.
{
  let b = "", cell = 110;
  Object.entries(EYES).forEach(([id, e], i) => {
    const x = 20 + i * cell;
    b += rects({ ...base, species: "blob", rarity: "uncommon", eyes: id }, "work", x + 7, 16, 4);
    b += label(`${e.glyph} ${e.name}`, x + 55, 128, INK);
  });
  writeFileSync("docs/eyes.svg", svg(40 + 6 * cell, 144, b));
}
// Header strip: a row of pets, no frame, for the top of the README.
{
  const cast = [["duck", "common", null, "work"], ["cat", "uncommon", "beanie", "idle"], ["dragon", "legendary", "crown", "done"], ["axolotl", "rare", "propeller", "work"],
    ["ghost", "epic", "halo", "blocked"], ["capybara", "uncommon", "tophat", "idle"], ["robot", "rare", "wizard", "work"], ["octopus", "legendary", "tinyduck", "done"]];
  let b = "";
  cast.forEach(([species, rarity, hat, pose], i) => { b += rects({ species, rarity, hat, eyes: "dot", shiny: false }, pose, 8 + i * 80, 4, 3); });
  writeFileSync("docs/header.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${16 + cast.length * 80} 80" width="${16 + cast.length * 80}" height="80" shape-rendering="crispEdges">${b}</svg>\n`);
}
console.log("wrote docs/*.svg");
