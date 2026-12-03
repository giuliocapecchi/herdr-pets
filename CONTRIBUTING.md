# Contributing

Thanks for helping with Herdr Pets. This page covers how the mod is laid out, how to try a change in Herdr and what to check before opening a pull request.

## Layout

The mod lives in `mods/pets/`. Most of it is plain JavaScript with no Herdr in it, so it runs under Node and has tests:

| File | What it does |
|---|---|
| `sprites.js` | The 18 species as shapes on a 24×24 grid, hats, eyes, poses, the egg, rarities and their colours |
| `roll.js` | Rolling a pet, keeping one per agent, when an egg hatches |
| `store.js` | Writing sprites as SVG files under `data/pets/sprites/`, once |
| `fx.js` | The rarity effects (light, beams, holographic sheen, glow) as SVG pictures |
| `collection.js` | The collection file and its save queue |
| `server.js`, `queue.js` | Server mode (optional): the client, syncing the collection, and the eggs queued for a pull |
| `radar.js`, `hatch.js`, `options.js`, `runs.js` | The stats pentagon, the hatching steps, the agent type styles, sprite runs |
| `parts.js`, `row-visibility.js` | Stars after a pet's name, which overlay a copy is; hiding rows on folded machines |

The views use Herdr's `gpui-kit` and only run inside Herdr. `main.js`, `agents.js`, `menus.js`, `sidebar.js` and `spaces.js` are Herdr's `sheet-side` mod (0.1.19), unchanged except the lines marked `// pets:` in `main.js` and `agents.js`: keep pets' code out of them, in `rows.js` (the pets in the list), `overlays.js` (card, swap menu, collection, ✦ menu) and `sprite-cache.js`, and keep the hooks few, each line marked. The other views are `card.js`, `collection-view.js`, `holo.js` and `sprite-view.js`. `RECIPE.md` describes the whole mod in words, the way Herdr's gallery expects.

## Try a change

```sh
node --test mods/pets/tests/*.test.js   # the pure modules
herdr-app check mods/pets               # Herdr (0.1.19) loads the mod and reports what's wrong
./install.sh                            # copies it into Herdr, which reloads it at once
```

Herdr shows the change as soon as `install.sh` has run. `herdr-app shot` saves a screenshot of the window, and `herdr-app status` lists any mod errors.

## Art

- **Species, hats, eyes and poses** are in `sprites.js`. After changing how anything looks, bump `ART_VERSION` in `store.js`: Herdr keeps the old SVG files otherwise.
- **Rarity effects** are in `fx.js`. After changing one, bump `FX_VERSION`.
- **Pixel sizes:** draw pets at whole multiples of 24 px (48, 96, 120…), or some pixels come out wider than others.

## README pictures

`node tools/render-docs.mjs` redraws the GIFs in `docs/` from the real sprite code; it needs ImageMagick. `docs/cards.gif` and `docs/collection.png` are screenshots of the app: retake them when the card or the collection changes. `preview.png` (1600×1000, the herdr.dev gallery card) puts the title, a row of pets, an agents-list screenshot and `docs/collection.png` together; redo it when they change. Use example tab names in any screenshot, never real ones.

## Rules of the mod

- **Fail loud.** A failure reaches a person: a log line and one Herdr notification, never a silent fallback. The collection file is never overwritten when it can't be read.
- **Animate only what's seen.** Native loops run while drawn, so the agents list moves only for working and needs-you pets. Effects belong in the card and the collection.
- **Write the test first** for anything in the pure modules, and watch it fail.

## Pull requests

Describe what was wrong, what changed and how you checked it, with a screenshot when something looks different. Say what you couldn't test, for example macOS or Windows.
