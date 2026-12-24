# Herdr Pets

Every agent in the sidebar gets a pixel-art pet that acts out what it's doing. 18 species, five rarities,
like Claude Code's old `/buddy`. Click a pet for its card.

![Herdr Pets](preview.png)

## What you see

- **Agents list** (the `agents` block of the sidebar, 268px wide): Herdr 0.1.19's sheet sidebar list
  (`sheet-side`, part `agents`): heading "Agents N", priority or grouped-by-space sections, pins,
  helper trees, as upstream. Each row is 40px tall instead of 30: the pet at 32px where upstream draws the
  program icon, then upstream's title (grouped: the tab's name or the agent's own title; priority and
  pinned: `space · detail`), under it stars for Rare and up in the rarity's colour (`#5f9bff` Rare,
  `#b47bf0` Epic, `#f0b43a` Legendary, `✦` for shiny), then upstream's machine label, helper fold, the
  time since the status changed (the pin button on hover) and Herdr's status mark.
- **✦ in the list's heading**, before upstream's sort button: a menu with **Collection** and **Show the
  agent type**. The sort button opens the shipped `agents` mod's sort menu, as in `sheet-side`.
- **Agent type**, picked in the ✦ menu or the palette (`pets.type-<style>` entries in `mod.json`), kept in
  shared state `pets.agentType`, default "Icon before the name": the program's logo before the title; a
  second line with its logo and name (the stars after them); a badge (the logo on a dark 17px disc at the
  pet's bottom-right, a 13px one in the rail); or the logo in grey before the time.
- **Rail** (sidebar narrower than 160px): upstream's 36×26 cell with the pet at 18px in the program
  icon's place, and Herdr's compact status mark beside it.
- **Pet card** (264×440 popup), in its rarity's own dark palette (`card` in `RARITIES`, whatever the
  theme), with a 2px border in the rarity's colour: a 140px hero with a vertical gradient (rarity light →
  hero colour), the pet at 96px (a whole multiple of its 24px grid, so every pixel is the same size), a pill of stars top left, `✦ shiny` top right when shiny and pixel
  sparkles for Epic and Legendary; then the name (22px, weight 800) with the species in a pill; the five
  stats (DEBUGGING, PATIENCE, CHAOS, WISDOM, SNARK) as a pentagon painted with `window.paint_path`
  (outer ring, a ring at half, the pet's shape filled in the rarity's colour), each name at its corner
  and only the best one with its number; and the species' one-liner in a pixel RPG dialogue
  box at the bottom: a cream frame and a deep inside (`card.deep`) with stepped corners, the pet's name in
  capitals on a tag in the rarity's colour across its top edge, JetBrains Mono, and a ▼ bobbing in the corner.
  A round × on a dark disc, top right (`closeButton`), closes it; the collection has the same one.
- **Shiny card**: the frame is a 2px rainbow (five two-colour gradient bands, GPUI gradients having two
  stops), and behind the pet the rainbow at 30% plus a layer of diagonal light (`Background.pattern_slash`)
  sliding left and right with `.loop("left")`; the pet and the pills stay on top.
- **Rarity effects** behind the pet, in the card and the collection's panel only (they animate while
  open), drawn as SVG pictures (`fx.js`, written once under `data/pets/fx/` like the sprites) because
  GPUI paints no radial or many-stop diagonal gradients and doesn't clip painted layers to rounded
  corners: Uncommon and up, a soft round light (breathing on an Epic); Epic, five motes rising and
  fading, moved by a 66 ms redraw while shown; Legendary, wide soft gold beams cross-fading between two
  positions and six twinkling sparkles; shiny, a diagonal rainbow with fine light lines, shimmering
  the same way, and rainbow motes and sparkles. Around the card, from Uncommon up, a blurred light in
  the rarity's colour (the rainbow for a shiny); the popup is 292×468 to hold it.
- **Collection** (980×640 dialog, frameless; **Collection** in the ✦ menu and the palette entry
  `pets.collection` in `mod.json`): the 18 species in a 6×3 grid of 96px tiles (pets at 48px). A met species wears its best pet's rarity
  palette (rarity, then shiny, then stat total), shiny ones in a rainbow frame, with `★…  ×N`; one not
  met is a dashed tile with the species' shape in one grey and `???`. On top: pets met, shinies, since
  when, `N / 18 species` and a bar of found species by their best grade. On the right (300px): the
  chosen pet in its palette (sheen if shiny), and everyone met of the species, newest first, each
  clickable, with agent, space, date and `● with you` or `gone`.
- **Collection file** `data/pets/collection.json` (`{v:1, pets:[…]}`): the list copy appends every pet of
  a listed agent once, keyed by encounter ID. Older rolls keep their key based on terminal and traits.
  The list reads and writes against what it
  read (`writeTextFile` with `expected`), again if another copy wrote first. A file that isn't a
  collection, of another version, or with damaged rows is reported (log + one notice) and never
  overwritten; nor is a write that would pass 1 MiB (what `readTextFile` reads). Pets seen go into one
  queue per session (`makeRecorder`) and stay there until saved, retried a minute after a failure.
- **Sprites**: 24×24 pixel art drawn from shapes per species (duck, goose, blob, cat, dragon, octopus,
  owl, penguin, turtle, snail, ghost, axolotl, capybara, cactus, robot, rabbit, mushroom, chonk), with an
  automatic outline and shading. Rare and up tint the outline (`#1a4aa8`, `#5a2196`, `#7a4f00`); Epic and
  Legendary add a translucent aura; Legendary adds sparkles; shiny rotates the species' colours by 150°,
  except goose, ghost, robot and rabbit, which the rotation would barely change: they carry a shiny
  palette of their own (black swan, violet, fire red with the robot's antenna light cyan, lime).
  Six eye styles and seven hats (never on Common).

## How it behaves

- **Rarity**: Common 50%, Uncommon 27%, Rare 14%, Epic 6%, Legendary 3%, and a 2% shiny on any grade.
- **working**: the pet hops one pixel every 800ms, with a sweat drop on the up frame and motion lines on
  the down frame.
- **blocked**: a red `!` in the top-right corner that bobs one pixel up and down (700ms); it never changes colour or blinks.
- **done**: happy eyes and gold stars, as one still image (done can last for hours).
- **idle**: asleep: shut eyes and a `Zz` in the top-right corner, as one still image (no animation).
- A main agent gets no pet until Herdr sees it working or done after having seen it idle (the
  person wrote to it). Working before idle doesn't count: Codex spins its title while its MCP
  servers start and Herdr reads that as working, also right after a trust prompt (needs-you). An
  agent started with its prompt on the command line hatches at its second prompt. Until then the row shows a pear-shaped 24×24 egg (`eggGrid`, one still image). When it gets its
  pet, the row plays the hatching (`hatch.js`): the egg wobbles (0.7 s, a `left` loop), cracks (0.6 s),
  bursts into the bottom shell with flying pieces and sparkles (0.5 s), then the pet. A sub-agent (a
  terminal with a `parent`) hatches at once, with no egg.
- A new agent draws its species at random, 1 in 18, repeats included (a full set takes about 62 agents). Its pet is kept in shared state `pets.cast` by terminal address and dropped when the
  terminal ends. Right after Herdr starts (no terminals known yet) nothing is dropped.
- Clicking a row focuses its agent; clicking the pet opens the card (in the wide list; in the rail a
  click focuses). Sub-agents with a pane get a pet in their nested row (18px), whose click opens its
  card; sub-agents without one, or parked since, keep the program icon.
- Right-click a pet in the list, rail or sub-agent row to open **Swap pet**. The menu shows the best
  pet encountered per species, highest rarity first, then shiny, stat total and most recent encounter.
  A species met in more than one look (rarity, shiny, eyes, hat) has a button with their number: it lists
  them all, best first, one row per look with its hat, and the heading goes back.
  Pets in use (held by a listed agent, or on a machine that hasn't answered yet) appear dimmed
  with **Already assigned**. A selected pet keeps its original collection
  entry when it moves to the new agent.
- Pets are kept by terminal address: a shell left open after its agent exits keeps the pet for the
  next agent started in it, unless the pet is taken in the swap menu meanwhile: it moves to the
  agent that took it, and the next agent in that shell starts from an egg.

### Optional machine visibility

A layout can connect the Agents list to another visible mod's machine fold state. Set these
`props` on the `pets` block, next to `part` (these names are examples):

```json
{"part": "agents", "rowVisibility": {"mod": "my-spaces", "key": "my-spaces.foldedMachines"}}
```

The named mod publishes an array of folded machine names to the shared key (`null` means
**This computer**; an empty array shows all). Pets ignores the setting if the source block is
not shown or the value is invalid. The setting affects sidebar rows only, including pinned
rows and helpers; it does not stop agents or change their pets or collection. When it hides every
agent, the list says they are on collapsed machines. Omit it to keep the default.

### Optional space visibility

A layout can also narrow the list to some spaces, for example the spaces of a project another mod
filters on. Set `spaceVisibility` next to `part` (these names are examples):

```json
{"part": "agents", "spaceVisibility": {"mod": "my-spaces", "part": "spaces", "key": "my-spaces.shownSpaces"}}
```

The named mod publishes an array of space ids to the shared key (remote ones are `machine/id`, as
Herdr gives them); only agents in those spaces get a row. A filter must not hide someone waiting for
you: the focused agent, and every agent that is blocked or has a blocked or failed helper, always
shows. Pets ignores the setting if the source block is not shown (with `part`, a block of that mod
whose `props.part` is that, so a list its source no longer draws cannot linger) or the value is not an array of
strings (`null` shows every space). Helpers are not filtered by space; they stay under their agent.
When it hides every agent, the list says so. Omit it to keep the default.

## Built from

- Layout `pets`: Herdr's `main` (0.1.19: `sheet-side`, `sheet-tabs`, `sheet-pane`, and its `options`)
  with the `agents` block's content set to `{ "mod": "pets", "props": { "part": "agents" } }`;
  preview `layouts/pets.svg`. The other three `sheet-side` blocks stay Herdr's.
- Mod `pets`: a copy of Herdr's `sheet-side` mod (0.1.19). `menus.js`, `sidebar.js` and `spaces.js` are
  verbatim (`main.js` imports them, and an untrimmed copy keeps the diff against upstream down to the
  hooks); `main.js` and `agents.js` are verbatim except the lines marked `// pets:`, which call pets' own
  files:
  - `main.js`: import `overlays.js`; in `init`, a copy opened as a pets overlay (`petCard`, `petSwap`,
    `collection`, `petsMenu`) becomes a `PetOverlay`; in `render`, it draws it; the heading's sort button
    gets ✦ before it (`beside`); the empty list says when `rowVisibility` or `spaceVisibility` hides every agent (`hiddenNote`); the
    heading counts only the agents those props leave (`shownAgents`).
  - `agents.js`: import `rows.js`; `AgentList` makes a `PetRows`; in `row`, the pet replaces the icon
    (`rowPet`), the row is `PET_ROW_H` (40) tall, the title is wrapped by `title` (agent type, stars), and
    `typeRight` adds the "right" logo, the machine label truncates instead of squeezing the title;
    in `subRow`, `subPet`; in `rows`, `see` gives every agent its pet
    before any filtering, `visible` applies `rowVisibility` to helpers and `shownAgents` both props to rows, and the rail cell shows
    `railPet`.
  Overlays upstream opens as `mod: "sheet-side"` (machines, space menus) or `mod: "agents"` (sort) stay
  the shipped mods'.
- Pets' own files: `rows.js` (`PetRows`: pets, eggs, hatching, the collection queue, the row pieces),
  `overlays.js` (`PetOverlay`: card, swap menu, collection, ✦ menu), `sprite-cache.js` (writes the frames
  a render asked for right after it, on the copy's `init` context), `parts.js` (pure: `starsOf`,
  `overlayOf`, `CAST_KEY`), `sprites.js` (species, palettes, hats, eyes, `compose(pet, pose, frame)` →
  24×24 colour grid), `roll.js` (`rollPet`, `reconcile`), `runs.js`, `store.js` (grid → SVG of `<rect>`
  runs), `card.js`, `collection.js`, `collection-view.js`, `fx.js`, `holo.js`, `hatch.js`, `radar.js`,
  `options.js`, `row-visibility.js`, `sprite-view.js`. `install.sh` checks the mod in a staging folder
  before anything moves and marks its install with `mods/pets/.herdr-pets`.
- To follow a new Herdr: copy the new `sheet-side` over the five upstream files and put the `// pets:`
  lines back (`diff` against the old upstream copy shows exactly them).
- Sprites are SVG files written once with `writeTextFile` to `data/pets/sprites/<key>.svg` and shown with
  `image()`; the two frames swap with a native `.loop("opacity", …)` swinging far past 0..1, which makes a
  crisp cut.
- Herdr functions: `agents`, `terminals`, `panes`, `spaces`, `shared`/`setShared`, `layoutOptions`,
  `openOverlay`, `notify`, `appHome`, `readTextFile`, `writeTextFile`, `checking`, `nextCommand`,
  `setAgentOrder`, `run` (`pane.focus`, `terminal.pin`, `terminal.peek`, `layout.resize`).

## Watch out

- On Herdr 0.1.18, writing with `fs/promises` from a mod failed ("outside every granted write root"),
  even though AGENTS.md lists it; `writeTextFile` from `herdr` works and creates folders. Don't write under `mods/`: every file there hot-reloads the mod.
- Drawing sprites as native per-pixel `div`s works but costs about 30 points of CPU with a handful of
  agents, because loops redraw the window every frame. Use images, and keep idle and done pets still
  (only working and needs-you pets loop).
- `herdr-app check` ends before async work finishes: test writes in a live pane. It also renders only the
  default part (`spaces`) with no agents, so the pets' rows and overlays need a live window, or a scratch
  copy with `part` and fake agents patched in.
- Herdr 0.1.18 can't load the mod (`layoutOptions` is missing): `install.sh` stops at its check.
- Mods can't delete files, so `data/pets/sprites/` only grows (about 6.5 KB per frame); it is a cache
  (a running copy remembers what it wrote, so deleting it takes a restart).
- A pet is dropped only when its agent isn't listed, its terminal is gone and its machine has
  answered (`machines()` layout `ready`): otherwise remote pets would be re-rolled at every start.

## Done when

- `node --test mods/pets/tests/*.test.js` passes (rarity split within ±1 point over 100k rolls, every
  species × hat × eyes × pose fits the grid, colours are `#rrggbb[aa]`).
- `herdr-app check mods/pets` passes on Herdr 0.1.19.
- With agents working, blocked, done and idle, each row shows its pet in the matching pose, and idle pets
  are asleep.
- Making `data/pets/sprites` unwritable shows program icons and one error toast; restoring it brings the
  pets back on a later redraw (the list and the card redraw every 30 s; a failed frame is retried after
  60 s, so within about 90 s).
