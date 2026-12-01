<p align="center">
  <img src="docs/header.gif" alt="A duck, a cat, a dragon, an axolotl, a ghost, a capybara, a robot and an octopus as pixel pets" width="656">
</p>

<h1 align="center">Herdr Pets</h1>

<p align="center">
  <em>Revival of Claude Pets, inside Herdr.</em><br>
  A pixel pet for every agent in the <a href="https://herdr.dev">Herdr</a> desktop app.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Herdr-0.1.18-4e7a32" alt="Herdr 0.1.18">
  <img src="https://img.shields.io/badge/license-MIT-a8875a" alt="MIT license">
</p>

Claude Code once gave you a `/buddy`: a little companion with a species, a rarity and stats. Herdr Pets brings it back, one per agent: every agent you start draws its own pet, and the pet acts out what the agent is doing.

<p align="center"><img src="preview.png" alt="The Herdr agents list with a pet on every row, next to the card of a Legendary goose called Biscuit" width="900"></p>

## Pets

Each agent gets one of 18 species, drawn at random: duck, goose, blob, cat, dragon, octopus, owl, penguin, turtle, snail, ghost, axolotl, capybara, cactus, robot, rabbit, mushroom and chonk. Its pose follows the agent: it hops while working, raises a red `!` when it needs you, cheers when done and falls asleep when idle.

<p align="center"><img src="docs/poses.gif" alt="A rare dragon in four poses: working, needs you, done, idle asleep" width="560"></p>

## Hatching

A new agent shows an egg. At your first prompt it wobbles, cracks and hatches, so opening terminals alone doesn't fill your collection. Sub-agents hatch at once.

<p align="center"><img src="docs/hatch.gif" alt="An egg wobbles, cracks, bursts and a dragon comes out" width="220"></p>

## Cards

Click a pet for its card: its name, species, five stats and a line of its own. Epic and Legendary cards come alive, and 1 pet in 50 is shiny, with a holographic card.

<p align="center"><img src="docs/cards.gif" alt="Four animated cards: an Epic axolotl, a shiny Epic cat, a Legendary dragon and a shiny Legendary owl" width="900"></p>

| Grade | Chance | Lowest stat |
|---|---|---|
| ★ Common | 50% | 5 |
| ★★ Uncommon | 27% | 15 |
| ★★★ Rare | 14% | 25 |
| ★★★★ Epic | 6% | 35 |
| ★★★★★ Legendary | 3% | 50 |

## Collection

Every pet you meet is kept. Open the collection with ✦ in the agents list, or **Pets: collection** in the command palette: each species shows the best pet you met of it, or a shadow until you meet one.

<p align="center"><img src="docs/collection.png" alt="The collection: 18 species, 13 met, a Legendary dragon shown on the right" width="900"></p>

## The bestiary

<p align="center"><img src="docs/bestiary.gif" alt="All 18 species in pixel art, with a mix of rarities, hats and poses" width="740"></p>

From Uncommon up, pets wear one of seven hats, and every pet has one of six eye styles.

<p align="center"><img src="docs/hats.gif" alt="A cat wearing each hat: crown, top hat, propeller, halo, wizard, beanie and tiny duck" width="790"></p>
<p align="center"><img src="docs/eyes.gif" alt="A blob with each eye style: dot, star, cross, ring, swirl and round" width="680"></p>

## Install

Made for Herdr 0.1.18. Tested on Linux; macOS should work but is untested.

```sh
git clone https://github.com/giuliocapecchi/herdr-pets
cd herdr-pets
./install.sh
herdr-app do layout.switch '{"name":"pets"}'   # or press ctrl-shift-l until you reach Pets
```

The script installs the `pets` mod and layout into `~/.config/herdr-app` (`HERDR_APP_HOME` picks another folder). It never overwrites a `pets` it didn't install, and never switches your layout. Run it again to update.

To use the pets in a layout of your own, point its agents block at the mod: `{ "id": "agents", "type": "block", "content": { "mod": "pets" } }`.

On Windows, or to let your agent do it, ask it: *"Add the Herdr layout at github.com/giuliocapecchi/herdr-pets"*. `RECIPE.md` describes the whole build.

The program each agent runs shows as its logo before the name; the list's menu (top right) and the command palette (**Pets: show agent type as…**) offer other styles.

### Uninstall

Switch to another layout first, then:

```sh
H="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
rm -rf "$H/mods/pets" "$H/data/pets/sprites" "$H/data/pets/fx"
rm -f "$H/layouts/pets.json" "$H/layouts/pets.svg"
```

This keeps your collection (`data/pets/collection.json`); `rm -rf "$H/data/pets"` deletes it too.

## Editing the art

Species are shapes on a 24×24 grid in `mods/pets/sprites.js`. After a change, run `node --test mods/pets/tests/*.test.js`, then `node tools/render-docs.mjs` for these pictures (GIFs need ImageMagick), and bump `ART_VERSION` in `mods/pets/store.js`.

## Credits

- The species and stats follow Claude Code's `/buddy`; the odds are kinder. The pixel art is original.
- `mods/pets/main.js` is a modified copy of Herdr's own `agents` mod (Apache-2.0); see [NOTICE](NOTICE).

## License

MIT, except the parts derived from Herdr listed in [NOTICE](NOTICE).
