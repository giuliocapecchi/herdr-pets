<p align="center">
  <img src="preview.png" alt="Herdr Pets, a pixel pet for every agent: a row of pets above the Herdr agents list, with a pet on every row, and the collection with a Legendary dragon" width="900">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Herdr-0.1.19%20%7C%200.1.20-4e7a32" alt="Herdr 0.1.19 | 0.1.20">
  <img src="https://img.shields.io/badge/license-MIT-a8875a" alt="MIT license">
</p>

<p align="center">
  Claude Code's <code>/buddy</code>, back as a pixel pet for every agent in the <a href="https://herdr.dev">Herdr</a> desktop app.
</p>

## Install

Made for Herdr 0.1.19 and its new sidebar (older versions can't load it); works unchanged on 0.1.20. Tested on Linux; macOS should work but is untested.

Find it in the [Herdr gallery](https://herdr.dev/gallery/) and copy its prompt, or tell your agent in Herdr:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/giuliocapecchi/herdr-pets/tree/main
```

Or by hand:

```sh
git clone https://github.com/giuliocapecchi/herdr-pets && herdr-pets/install.sh
```

Then press `ctrl-shift-l` until you reach Pets.

To update, run `git pull && ./install.sh` in `herdr-pets/` again, or ask your agent. Your collection stays.

To remove it, run `herdr-pets/install.sh --uninstall`. Your collection stays; `--purge` deletes it too.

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

Every pet you meet is kept. Open the collection from the ✦ menu in the agents list's heading, or **Pets: collection** in the command palette: each species shows the best pet you met of it, or a shadow until you meet one.

<p align="center"><img src="docs/collection.png" alt="The collection: 18 species, 13 met, a Legendary dragon shown on the right" width="900"></p>

## Team server (optional)

A team can run a Pets server that draws the pets instead of your computer, at the same odds and at a pace it sets. **Pets: connect to a server** in the command palette asks for its address (https, or http only for a server on this computer) and your personal token; only the token is sent, never agent, space or terminal names. Eggs then wait in a queue until the server gives a pull (right-click one to give it a pet from your collection instead), `collection.json` becomes a copy of the server's collection (the old file is kept once as `collection.before-server.json`), and while the server is unreachable or refuses the token, queued eggs are ringed in red and say why on hover, with one notification per change. **Pets: disconnect from the server** goes back to rolling locally. Without a server nothing changes.

## All 18 species

<p align="center"><img src="docs/bestiary.gif" alt="All 18 species in pixel art, with a mix of rarities, hats and poses" width="740"></p>

From Uncommon up, pets wear one of seven hats, and every pet has one of six eye styles.

<p align="center"><img src="docs/hats.gif" alt="A cat wearing each hat: crown, top hat, propeller, halo, wizard, beanie and tiny duck" width="790"></p>
<p align="center"><img src="docs/eyes.gif" alt="A blob with each eye style: dot, star, cross, ring, swirl and round" width="680"></p>

## Credits

- The species and stats follow Claude Code's `/buddy`; the odds are kinder. The pixel art is original.
- `mods/pets/` is built on a copy of Herdr's own `sheet-side` mod (Apache-2.0): `main.js` and `agents.js` with a few lines marked `// pets:`, `menus.js`, `sidebar.js` and `spaces.js` unchanged; see [NOTICE](NOTICE).

## License

MIT, except the parts derived from Herdr listed in [NOTICE](NOTICE).
