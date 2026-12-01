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
  <img src="https://img.shields.io/badge/Linux-tested-FCC624?logo=linux&logoColor=black" alt="Linux tested">
  <img src="https://img.shields.io/badge/macOS-untested-999999?logo=apple&logoColor=white" alt="macOS untested">
  <img src="https://img.shields.io/badge/license-MIT-a8875a" alt="MIT license">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/species-18-5f9bff" alt="18 species">
  <img src="https://img.shields.io/badge/rarities-5%20%2B%20shiny-f0b43a" alt="5 rarities plus shiny">
  <img src="https://img.shields.io/badge/hats-7-b47bf0" alt="7 hats">
</p>

Claude Code once gave you a `/buddy`: a little companion with a species, a rarity and stats. Herdr Pets brings it back, one per agent: every agent you start draws its own pet, and the pet acts out what the agent is doing.

<p align="center"><img src="preview.png" alt="The Herdr agents list with a pet on every row, next to the card of a Legendary goose called Biscuit" width="900"></p>

- **Egg:** a new agent shows an egg until Herdr sees it at work after your first prompt; then it wobbles, cracks, bursts and the pet is out. If it worked while Herdr was closed, it hatches at its next prompt. Opening terminals alone doesn't fill your collection. Sub-agents hatch at once: their parent gave them a task.
- **Agents:** 18 species, as in `/buddy`: duck, goose, blob, cat, dragon, octopus, owl, penguin, turtle, snail, ghost, axolotl, capybara, cactus, robot, rabbit, mushroom and chonk. A new agent draws one of the 18 at random, so two agents can share a species and seeing them all takes about 62 agents.
  - **Working:** it hops and sweats.
  - **Needs you:** a red `!` bobs over its head.
  - **Done:** happy eyes and gold stars, until you look.
  - **Idle:** it falls asleep, `Zz`.
- **Card:** click a pet to see it big, in its rarity's colours, with its name, species, its five stats (DEBUGGING, PATIENCE, CHAOS, WISDOM, SNARK) as a pentagon and a line of its own in a pixel dialogue box ("I've already dug three tunnels through your monorepo").
- **Epic and Legendary** cards come alive: an Epic's aura breathes and motes of light drift behind it; a Legendary has slow beams of gold and twinkling sparkles.
- **Shiny:** 1 in 50 pets is shiny, whatever its rarity: new colours and a holographic card, with a rainbow frame and a sheen sliding behind the pet.
- **Collection:** every pet you meet is kept in a collection, open it with ✦ in the agents list or **Pets: collection** in the command palette. Each of the 18 species shows the best pet you met of it (rarity first, then shiny, then stats), or a grey shadow until you meet one; pick it to see everyone you met, gone or still with you.
- **Looks:** six eye styles and seven hats. Common pets go bareheaded.
- **Agent type:** the logo of each agent's program (Claude Code, Codex, pi…) shows before its name; the list's menu (top right) and the command palette (**Pets: show agent type as…**) also offer a second line with the program and how long ago, a badge on the pet, or the logo on the right.
- **Rows:** each row shows the tab's name, the pet's stars from Rare up, how long ago the status changed and Herdr's status mark. In the narrow sidebar, only the pet.
- **Kept:** a pet belongs to its agent's terminal and stays while that terminal lives, across Herdr restarts. Sub-agents with a pane get one too, with their own card.

<p align="center"><img src="docs/poses.gif" alt="A rare dragon in four poses: working, needs you, done, idle asleep" width="560"></p>

## Rarities

<p align="center"><img src="docs/rarities.svg" alt="A capybara as Common, Uncommon, Rare, Epic, Legendary and Legendary shiny" width="760"></p>

Every new agent rolls a grade. The grades are those of `/buddy`, with kinder odds:

| Grade | Stars | Chance | Lowest stat | Looks |
|---|---|---|---|---|
| Common | ★ | 50% | 5 | no hat |
| Uncommon | ★★ | 27% | 15 | a hat |
| Rare | ★★★ | 14% | 25 | blue outline |
| Epic | ★★★★ | 6% | 35 | purple outline and aura |
| Legendary | ★★★★★ | 3% | 50 | gold outline, aura and sparkles |

### Shiny

On top of the grade, every pet has a **2% chance** of being shiny: its colours shift and its card turns holographic. A shiny Legendary is about one agent in 1,700. If one shows up, you'll know.

## The bestiary

<p align="center"><img src="docs/bestiary.gif" alt="All 18 species in pixel art, with a mix of rarities, hats and poses" width="740"></p>

### Hats

Every pet from Uncommon up wears one of seven.

<p align="center"><img src="docs/hats.gif" alt="A cat wearing each hat: crown, top hat, propeller, halo, wizard, beanie and tiny duck" width="790"></p>

### Eyes

<p align="center"><img src="docs/eyes.gif" alt="A blob with each eye style: dot, star, cross, ring, swirl and round" width="680"></p>

Idle pets close them and sleep, whatever their style.

## Install

Made for Herdr 0.1.18. Tested on Linux; macOS should work but is untested.

```sh
git clone https://github.com/giuliocapecchi/herdr-pets
cd herdr-pets
./install.sh
herdr-app do layout.switch '{"name":"pets"}'   # or press ctrl-shift-l until you reach Pets
```

The script checks the `pets` mod, then copies it and the `pets` layout (Herdr's own layout with the pets in the agents list) into `~/.config/herdr-app` (`HERDR_APP_HOME` picks another folder). Running it again updates them, moving the old copies to `backups/pets-<time>/`. If you already have a mod or layout called `pets` that it didn't install, it stops and changes nothing (`HERDR_PETS_REPLACE=1` moves yours to `backups/` instead). It doesn't switch your layout and doesn't touch `settings.json` or `programs.json`. It needs `bash`.

### In your own layout

Point your layout's agents block at the mod:

```json
{ "id": "agents", "type": "block", "content": { "mod": "pets" } }
```

### Update

```sh
git pull
./install.sh
```

### Windows, or with your agent

Ask your agent: *"Add the Herdr layout at github.com/giuliocapecchi/herdr-pets"*. Herdr's `AGENTS.md` tells it how, and `RECIPE.md` describes the whole build.

### Uninstall

Switch to another layout first (`ctrl-shift-l`), and point any layout of yours that uses `pets` back to `agents`. Then:

```sh
H="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
rm -rf "$H/mods/pets" "$H/data/pets/sprites"
rm -f "$H/layouts/pets.json" "$H/layouts/pets.svg"
```

This keeps your collection, `data/pets/collection.json`. To delete it too: `rm -rf "$H/data/pets"`.

Your backups in `backups/pets-*` stay; move one back to restore what an install replaced.

### Disk

Each look and pose is drawn once and kept in `~/.config/herdr-app/data/pets/sprites/`, about 6.5 KB per frame. Herdr mods can't delete files, so the folder only grows; delete it whenever you like and restart Herdr, and the pets you see are drawn again. If a sprite can't be written, the row shows the program icon, Herdr shows one error, and the sprite is tried again on a later redraw (within about a minute and a half).

Your collection is `~/.config/herdr-app/data/pets/collection.json`, about 250 bytes per pet. Herdr reads files up to 1 MiB, so it holds about 4,000 pets: past that, new pets aren't saved and Herdr says so. Deleting the sprites keeps it.

## Editing the art

Species are shapes on a 24x24 grid in `mods/pets/sprites.js`, outlined and shaded automatically; hats, eyes and poses are layered on top. After a change:

```sh
node --test mods/pets/tests/*.test.js   # sprites, rolls and the sprite cache
node tools/render-docs.mjs              # the images in this README (GIFs need ImageMagick)
```

Bump `ART_VERSION` in `mods/pets/store.js` so Herdr draws the new looks instead of the cached ones.

## Credits

- The species, odds and stats follow Claude Code's `/buddy`. The pixel art here is original.
- `mods/pets/main.js` is a modified copy of Herdr's own `agents` mod (Apache-2.0); see [NOTICE](NOTICE).

## License

MIT, except the parts derived from Herdr listed in [NOTICE](NOTICE).
