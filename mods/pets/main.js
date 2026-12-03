// Herdr Pets: the agents list where every agent draws a pixel-art pet with a rarity.
// Built on Herdr's `agents` mod (0.1.19), with rows that lead with the tab's name.
// Agents in grouped or priority views; parents take their most urgent sub-agent's place.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, panes, focused, spaces, run, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, window, layout, notify, machines, appHome, readTextFile, writeTextFile, checking, nextCommand } from "herdr";
import { reconcile, dropPredicate, hatchedBy, rested, validPet } from "./roll.js";
import { petImage, poseOf } from "./sprite-view.js";
import { makeStore, spriteKey, SPRITE_DIR, framesOf, EGG } from "./store.js";
import { SPECIES, rarity } from "./sprites.js";
import { rowFilter } from "./row-visibility.js";
import { petCard, POPUP_W, POPUP_H } from "./card.js";
import { animates } from "./holo.js";
import { FX_DIR } from "./fx.js";
import { collectionPage } from "./collection-view.js";
import { hatchStage, HATCH_STEPS } from "./hatch.js";
import { AGENT_TYPE_KEY, AGENT_TYPE_STYLES, agentTypeStyle, styleFromCommand } from "./options.js";
import { parseCollection, saveNew, entryId, swapChoices, restorePet, makeRecorder, COLLECTION_PATH } from "./collection.js";

const CAST_KEY = "pets.cast";
const ROW_SPRITE = 32;
const RAIL_SPRITE = 24;
const SUB_SPRITE = 18;
const RETRY_MS = 60000;
const DEX_RELOAD_MS = 10000;
const SWAP_ROW_H = 45;
const SWAP_LIST_MAX_H = 5 * SWAP_ROW_H;

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

// Drops what an agent puts before its title: a status glyph or spinner and the separator
// after it ("✦  Working", "⠋ - Thinking"), and Codex's blinking "[ ! ] " / "[ . ] " mark.
// Stops at an opening bracket or quote, so a title that starts with one ("[web] login") keeps it,
// and at an emoji ("🔴 login", "❤️ deploy"), except for known status marks.
const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    // First agent, else first focused terminal, else first terminal in the tab.
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

function title(tab, l) {
  const prog = l?.program?.name;
  const live = clean(l?.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((l?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== (l?.terminal ?? l?.address) && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
// A sub-agent without a pane isn't in agents(): its raw word, error counting as
// blocked. It's never done: it reports to its parent, and the parent's done is the news.
// A kept sub-agent (one with a pane) is in agents() too: it keeps its own status, done included.
const kidStatus = (k, listed) => {
  if (listed.has(k.address)) return listed.get(k.address);
  const s = k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};
const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
];
const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// The agent's icon from the app's program table: a one-color glyph or a picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

export default class Pets extends View {
  init(_props, cx) {
    this.store = makeStore({ root: appHome(), read: readTextFile, write: writeTextFile });
    this.ready = new Set();
    this.asked = new Set();
    this.failedAt = new Map();
    this.wanted = [];
    // The card retries frames that failed to write on the same 30 s redraw as the list.
    if (props()?.petCard) { cx.timer.every(30000, (cx) => cx.notify()); return; }
    if (props()?.sortMenu) return;
    if (props()?.petSwap) {
      this.reads = 0;
      this.loadCollection(cx);
      return;
    }
    if (props()?.collection) {
      this.dex = { species: null, id: null };
      this.reads = 0;
      this.loadCollection(cx);
      // Re-read while open, to show pets met meanwhile; not while the window is hidden.
      cx.timer.every(DEX_RELOAD_MS, (cx) => { if (window()?.visible !== false) this.loadCollection(cx); });
      return;
    }
    this.folded = new Set();
    // Listed agents showing an egg in the last render, and pets hatching now (address → start, ms).
    this.eggs = new Set();
    this.hatching = new Map();
    // Listed agents Herdr has seen idle: only their working counts as a first prompt (rested()).
    this.rest = new Set();
    // "pets.collection" from the command palette (mod.json) opens the collection.
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "collection") this.openCollection();
        const style = styleFromCommand(c);
        if (style) setShared(AGENT_TYPE_KEY, style);
        cx.notify();
      }
    });
    // Each agent's last state and when it changed (ms), kept across restarts.
    try { this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}"); } catch { this.changed = {}; }
    if (!this.changed || typeof this.changed !== "object" || Array.isArray(this.changed)) this.changed = {};
    cx.timer.every(30000, (cx) => cx.notify());
  }

  // Stamps agents whose state changed. Done and idle count as one: looking at a
  // finished agent turns done into idle, and looking isn't the agent doing anything.
  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      if (this.changed[a.address]?.s === s) continue;
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    if (!dirty) return;
    // Gone and old: the list alone is empty right after a start.
    const listed = new Set(list.map((a) => a.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    localStorage.setItem("changed", JSON.stringify(this.changed));
  }

  since(a) {
    return this.changed[a.address]?.at ?? 0;
  }

  rank(a) {
    return RANK[a.status] ?? 0;
  }

  sortMenu(t) {
    const on = sortOf().id;
    return v_flex()
      .w_full()
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child("Sort agents"))
      .children(SORTS.map((s) => h_flex()
        .id(`sort-${s.id}`)
        .h(31)
        .px(8)
        .gap(9)
        .rounded(7)
        .items_center()
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared("agents.sort", s.id);
          closeOverlay(props().overlay);
        })
        .child(svg(`mods/workspace-chrome/${s.icon}.svg`).size(14).flex_none().text_color(t.muted))
        .child(div().flex_1().child(s.label))
        .when(s.id === on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)))))
      // Which program each agent is: picked here, shown by every copy of the list.
      .child(div().mx(8).my(5).h(1).bg(t.border))
      .child(div().px(8).pt(2).pb(6).text_size(11).text_color(t.dim).child("Show the agent type"))
      .children(AGENT_TYPE_STYLES.map((s) => h_flex()
        .id(`type-${s.id}`)
        .h(31)
        .px(8)
        .gap(9)
        .rounded(7)
        .items_center()
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared(AGENT_TYPE_KEY, s.id);
          closeOverlay(props().overlay);
        })
        .child(div().flex_1().child(s.label))
        .when(s.id === agentTypeStyle(shared(AGENT_TYPE_KEY)), (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)))));
  }

  // One pet per listed agent, kept in shared state so every copy (and the card) agrees. A pet goes
  // only when its terminal is gone and its machine has answered: right after a start, and while a
  // remote machine is still loading or unreachable, every pet stays.
  castFor(list, all) {
    this.rest = rested(this.rest ?? new Set(), list);
    const r = reconcile(shared(CAST_KEY), list.map((a) => a.address), dropPredicate(all, machines()), Math.random, hatchedBy(list, all, this.rest));
    if (r.corrupt) console.warn("pets: the stored pets weren't readable; every agent rolled a new one");
    for (const a of r.rerolled) console.warn(`pets: the stored pet for ${a} was unreadable; rolled a new one`);
    if (r.changed) setShared(CAST_KEY, r.cast);
    return r.cast;
  }

  // The pet's two frames for a status, or null until both files exist (then a redraw shows them).
  sprite(p, status, size) {
    return this.spriteAt(p, poseOf(status), size);
  }

  spriteAt(p, pose, size) {
    const nums = framesOf(pose);
    const frames = nums.map((f) => `${SPRITE_DIR}/${spriteKey(p, pose, f)}.svg`);
    if (frames.every((f) => this.ready.has(f))) return petImage(frames, pose, size);
    // A frame that failed is tried again after RETRY_MS (the 30 s redraw timer comes back to it).
    const due = (path) => !this.asked.has(path) || Date.now() - (this.failedAt.get(path) ?? Infinity) > RETRY_MS;
    nums.forEach((f, i) => { if (due(frames[i])) { this.asked.add(frames[i]); this.failedAt.delete(frames[i]); this.wanted.push([p, pose, f, frames[i]]); } });
    return null;
  }

  // An egg that got its pet in this render starts hatching; redraws at each stage's start.
  hatch(list, cx) {
    const now = Date.now();
    // A hatch whose agent left, or that is long over, is forgotten.
    for (const [address, start] of this.hatching) if (!this.listed.has(address) || now - start > 10000) this.hatching.delete(address);
    for (const a of list) {
      if (!this.eggs.has(a.address) || !this.cast[a.address] || this.hatching.has(a.address)) continue;
      this.hatching.set(a.address, now);
      for (const ms of HATCH_STEPS) cx.timer.after(ms, (cx) => cx.notify());
    }
    this.eggs = new Set(list.filter((a) => !this.cast[a.address]).map((a) => a.address));
  }

  // The pet for an address; while it hatches, the egg wobbling, cracking and bursting; an egg for a
  // listed agent that hasn't had a prompt yet; else `fallback` (also while frames aren't written).
  pet(address, status, size, fallback) {
    const p = this.cast?.[address];
    const start = this.hatching?.get(address);
    if (p && start !== undefined) {
      const stage = hatchStage(Date.now() - start);
      if (stage) {
        // A stage whose frame isn't written yet shows the plain egg, never the pet early.
        const egg = this.spriteAt(EGG, stage === "wobble" ? "egg" : `egg-${stage}`, size) ?? this.spriteAt(EGG, "egg", size);
        if (egg) return stage === "wobble" ? div().relative().child(egg).loop("left", { from: -1.5, to: 1.5, period: 180 }) : egg;
        return fallback;
      }
      this.hatching.delete(address);
    }
    if (p) return this.sprite(p, status, size) || fallback;
    if (!this.listed?.has(address)) return fallback;
    // Write the hatching frames now, so the first prompt can play them at once.
    this.spriteAt(EGG, "egg-crack", size); this.spriteAt(EGG, "egg-burst", size);
    return this.spriteAt(EGG, "egg", size) || fallback;
  }

  // Writes the frames asked for in this render; a frame that can't be written stays the program
  // icon, says why in the log, and posts one toast per session.
  writeWanted(cx) {
    if (!this.wanted.length || checking()) return;
    const jobs = this.wanted.splice(0);
    cx.spawn(async (cx) => {
      const results = await Promise.allSettled(jobs.map((j) => (j.make ? this.store.ensureFile(j[3], j.make) : this.store.ensure(j[0], j[1], j[2]))));
      results.forEach((r, i) => {
        if (r.status === "fulfilled") { this.ready.add(r.value); return; }
        this.failedAt.set(jobs[i][3], Date.now());
        const why = r.reason?.message ?? String(r.reason);
        console.error(`pets: ${why}`);
        // Once per Herdr session, not per copy: every card and layout switch is a new copy.
        if (!globalThis.__petsToasted) {
          globalThis.__petsToasted = true;
          notify({ title: "Pets", body: `Can't save pet sprites (${why}). Agents show their program icon instead.`, level: "error" });
        }
      });
      cx.notify();
    });
  }

  // An effect picture (fx.js) under data/pets/fx: its path once written, else null (and it's queued,
  // retried after a failure like a sprite).
  fxAt(name, make) {
    const rel = `${FX_DIR}/${name}.svg`;
    if (this.ready.has(rel)) return rel;
    if (!this.asked.has(rel) || Date.now() - (this.failedAt.get(rel) ?? Infinity) > RETRY_MS) {
      this.asked.add(rel);
      this.failedAt.delete(rel);
      const job = [null, null, null, rel];
      job.make = make;
      this.wanted.push(job);
    }
    return null;
  }

  // Epic motes move by time: while one is shown, redraw about 15 times a second.
  tick(cx, pet) {
    if (!animates(pet) || this.ticking) return;
    this.ticking = true;
    cx.timer.after(66, (cx) => { this.ticking = false; cx.notify(); });
  }

  // Every pet met goes into the collection file, once. One queue per Herdr session (globalThis is
  // shared by every copy): a pet seen is kept until it's saved, even if its agent ends meanwhile;
  // a failed save is logged, shown once, and tried again a minute later.
  record(list, cx) {
    if (checking()) return;
    // globalThis outlives a reload of this mod: a queue made by older code is replaced, keeping its pets.
    let rec = globalThis.__petsRecorder;
    if (rec?.make !== makeRecorder) {
      const old = rec;
      rec = globalThis.__petsRecorder = makeRecorder({
      save: (items) => saveNew(readTextFile, writeTextFile, items, Date.now(), `${appHome()}/${COLLECTION_PATH}`),
      onError: (e) => {
        const why = e?.message ?? String(e);
        console.error(`pets: ${why}`);
        if (!globalThis.__petsDexToasted) {
          globalThis.__petsDexToasted = true;
          notify({ title: "Pets", body: `New pets aren't being added to the collection: ${why}`, level: "error" });
        }
      },
      });
      rec.make = makeRecorder;
      rec.see(old?.items?.() ?? []);
    }
    rec.see(list.filter((a) => this.cast[a.address])
      .map((a) => ({ address: a.address, pet: this.cast[a.address], agent: a.program?.name ?? "", place: a.space_name ?? "" })));
    if (!rec.pending()) return;
    // When a save ends, a redraw drains what was seen during it.
    cx.spawn(async (cx) => { if (await rec.flush()) cx.notify(); });
  }

  // Reads the collection; only the newest read in flight may show its result, so an older, slower
  // one can't put back a stale snapshot. A file that can't be read is reported once.
  loadCollection(cx) {
    const n = ++this.reads;
    cx.spawn(async (cx) => {
      let col = null, error = null;
      try { col = parseCollection(await readTextFile(`${appHome()}/${COLLECTION_PATH}`)); } catch (e) { error = e?.message ?? String(e); }
      if (n !== this.reads) return;
      if (error && error !== this.colError) {
        console.error(`pets: ${error}`);
        notify({ title: "Pets", body: `Can't read the pet collection: ${error}`, level: "error" });
      }
      if (col?.bad && !this.badToasted) {
        this.badToasted = true;
        notify({ title: "Pets", body: `The pet collection has ${col.bad} damaged ${col.bad === 1 ? "entry" : "entries"}: they aren't shown, and new pets aren't saved until the file is fixed.`, level: "error" });
      }
      this.col = col ?? this.col;
      this.colError = error;
      cx.notify();
    });
  }

  openCollection() {
    // Every shown copy hears the palette command at once: only the first opens the page.
    if (Date.now() - (globalThis.__petsDexAt ?? 0) < 300) return;
    globalThis.__petsDexAt = Date.now();
    openOverlay({ mod: "pets", kind: "dialog", width: 980, height: 640, frame: "none", props: { collection: true } });
  }

  openCard(address) {
    openOverlay({ mod: "pets", kind: "popup", width: POPUP_W, height: POPUP_H, frame: "none", props: { petCard: address } });
  }

  petSwapTarget(address) {
    return (_e, cx) => {
      cx.stop_propagation();
      const start = this.hatching.get(address);
      if (start !== undefined && hatchStage(Date.now() - start)) return;
      openOverlay({ mod: "pets", kind: "popup", width: 290, height: 296, props: { petSwap: address } });
    };
  }

  petSwapMenu(t, address) {
    const cast = shared(CAST_KEY) ?? {};
    const choices = this.col && !this.colError ? swapChoices(this.col, cast) : [];
    const menu = v_flex().w_full().p(5).bg(t.popover)
      .child(div().px(8).pt(4).pb(6).flex_none().text_size(12).font_semibold().text_color(t.foreground).child("Swap pet"));
    const message = this.colError ? "Can't read the pet collection."
      : !this.col ? "Loading the collection…"
      : choices.length === 0 ? "No pets in the collection yet." : null;
    if (message) return menu.child(div().px(8).py(6).text_size(12).text_color(t.dim).child(message));

    // A scroll area needs an explicit height inside a content-sized popup.
    return menu.child(v_flex().id("pet-swap-list").h(Math.min(choices.length * SWAP_ROW_H, SWAP_LIST_MAX_H)).flex_none().overflow_y_scrollbar()
      .children(choices.map(({ pet, assigned }) => {
        const tier = rarity(pet.rarity);
        const species = SPECIES.find((s) => s.id === pet.species);
        return h_flex().id(`swap-${pet.id}`).h(SWAP_ROW_H).flex_none().px(8).gap(8).items_center().rounded(7)
          .when(!assigned, (el) => el.cursor_pointer().hover((el) => el.bg(t.hover)).on_click(() => {
            const next = restorePet(shared(CAST_KEY) ?? {}, address, pet);
            if (next && agents().some((a) => a.address === address)) setShared(CAST_KEY, next);
            else notify({ title: "Pets", body: "This pet swap is no longer available.", level: "error" });
            closeOverlay(props().overlay);
          }))
          .child(div().size(24).flex_none().when(assigned, (el) => el.opacity(0.45)).child(this.spriteAt(pet, "plain", 24) ?? div()))
          .child(v_flex().flex_1().min_w(0)
            .child(div().truncate().text_size(13).text_color(assigned ? t.muted : t.foreground).child(pet.name))
            .child(div().truncate().text_size(11).text_color(t.dim).child(assigned ? `${species.name} · Already assigned` : species.name)))
          .child(div().flex_none().text_size(11).text_color(assigned ? t.dim : tier.color).child(`${tier.name}${pet.shiny ? " ✦" : ""}`));
      })));
  }

  peek(addr) {
    run("terminal.peek", { terminal: addr });
  }

  // Live sub-agents of `addr`, depth first, each with the tree lines in front of it.
  tree(all, addr, lead = []) {
    const kids = all.filter((k) => k.parent === addr && k.state === "live");
    return kids.flatMap((k, i) => {
      const last = i === kids.length - 1;
      return [
        { t: k, lines: [...lead, last ? "└" : "├"] },
        ...this.tree(all, k.address, [...lead, last ? "" : "│"]),
      ];
    });
  }

  subRow(t, s, shown, compact) {
    const k = s.t;
    const st = kidStatus(k, this.listed);
    const pic = icon(k.program, 14, t.foreground);
    const on = k.address === shown;
    return h_flex()
      .id(`sub-${k.address}`)
      .pl(39)
      .pr(8)
      .rounded(8)
      .h(26)
      .flex_none()
      .gap(0)
      .items_center()
      .text_size(12.5)
      .when(on, (el) => el.bg(t.raised))
      .hover((s) => s.bg(t.hover))
      .on_click(() => (this.listed.has(k.address) ? run("pane.focus", { terminal: k.address }) : this.peek(k.address)))
      .children(s.lines.map(l => div().self_start().mt(-4).w(9).h(17).mr(4).flex_none()
        .when(Boolean(l), el => el.border_l(1.5).border_color(t.input))
        .when(l === "└" || l === "├", el => el.border_b(1.5).rounded_bl(6))))
      // A sub-agent with a pane (listed) shows its pet, and clicking the pet opens its card;
      // one without a pane, or parked since, keeps its program icon.
      .when(this.listed.has(k.address) && Boolean(this.cast?.[k.address]), el => el.child(div().id(`pet-${k.address}`).mr(8).cursor_pointer()
        .on_click((_e, cx) => { cx.stop_propagation(); this.openCard(k.address); })
        .on_mouse_down("right", this.petSwapTarget(k.address))
        .child(this.pet(k.address, st, SUB_SPRITE, pic ?? div().size(14)))))
      .when(!(this.listed.has(k.address) && this.cast?.[k.address]) && Boolean(pic), el => el.child(div().mr(8).child(pic)))
      .child(div().flex_1().truncate().text_color(on ? t.foreground : t.muted).child(k.name || k.template || k.program?.name || k.address))
      .child(this.status(t, { status: st }, compact));
  }

  // compact: a ! for blocked where a header already says "Needs you".
  status(t, a, compact = false) {
    const color = t[a.status] ?? t.dim;
    if (a.status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
    if (a.status === "blocked" && compact) return div().size(14).flex_none().rounded(4).bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (a.status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    // Idle: a ring; done: a dot.
    if (a.status === "idle") return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).mx(3).flex_none().rounded(4).bg(a.status === "done" ? color : t.dim + "00");
  }

  render(cx) {
    const t = theme();
    if (props()?.sortMenu) return this.sortMenu(t);
    if (props()?.petSwap) {
      const menu = this.petSwapMenu(t, props().petSwap);
      this.writeWanted(cx);
      return menu;
    }
    if (props()?.collection) {
      const cast = shared(CAST_KEY) ?? {};
      const live = new Set(agents().filter((a) => validPet(cast[a.address])).map((a) => entryId(a.address, cast[a.address])));
      const page = collectionPage({ col: this.col, error: this.colError, state: this.dex, live,
        sprite: (p, pose, size) => this.spriteAt(p, pose, size),
        pick: (species, id) => { this.dex = { species, id }; }, close: () => closeOverlay(props().overlay),
        fx: (name, make) => this.fxAt(name, make), shown: (pet) => this.tick(cx, pet) });
      this.writeWanted(cx);
      return page;
    }
    if (props()?.petCard) {
      const cast = shared(CAST_KEY) ?? {};
      const card = petCard(t, props(), cast, agents(), (p, status, size) => this.sprite(p, status, size), (name, make) => this.fxAt(name, make));
      this.tick(cx, cast[props().petCard]);
      this.writeWanted(cx);
      return card;
    }
    const collapsed = narrow();
    const sort = sortOf();
    let list = agents();
    this.listed = new Map(list.map((a) => [a.address, a.status]));
    let all = terminals();
    this.cast = this.castFor(list, all);
    this.hatch(list, cx);
    this.record(list, cx);
    const shown = focused()?.agent;
    const now = Date.now();
    this.track(list, now);
    // Visibility is presentation only; pet and status bookkeeping saw every agent.
    const rowVisibility = props()?.rowVisibility;
    const beforeFilter = list.length;
    const visible = rowVisibility && rowFilter(rowVisibility, layout(), shared);
    if (visible) {
      list = list.filter(visible);
      all = all.filter(visible); // Helpers can be on a different machine from their parent.
    }
    const allHidden = beforeFilter > 0 && list.length === 0;
    // A kept sub-agent (one with a pane) is in agents() too: where a tree shows
    // it, it gets no row of its own, unless it's pinned.
    const nested = new Set(collapsed ? [] : list.flatMap((a) => this.tree(all, a.address).map((s) => s.t.address)));
    list = list.filter((a) => a.pinned || !nested.has(a.address));
    const tabCounts = new Map();
    for (const a of list) tabCounts.set(a.tab, (tabCounts.get(a.tab) ?? 0) + 1);
    const byPriority = sort.id === "priority";
    // A helper's done is its own row's news: it doesn't pull a working parent out of Working.
    const kidRank = (k) => { const s = kidStatus(k, this.listed); return RANK[s === "done" ? "idle" : s] ?? 0; };
    const urgency = new Map(list.map((a) => [a.address, Math.max(this.rank(a), ...this.tree(all, a.address).map((s) => kidRank(s.t)))]));
    const rankOf = (a) => urgency.get(a.address);
    if (byPriority) list = [...list].sort((x, y) => rankOf(y) - rankOf(x) || this.since(y) - this.since(x) || y.seq - x.seq);
    const pinned = list.filter((a) => a.pinned);
    const rest = list.filter((a) => !a.pinned);
    list = [...pinned, ...rest];
    setAgentOrder(list.map((a) => a.address));

    const withKids = (a, i) => {
      const subs = collapsed ? [] : this.tree(all, a.address);
      const r = row(a, i, subs);
      if (this.folded.has(a.address)) return [r];
      return [r, ...subs.map((s) => this.subRow(t, s, shown, byPriority))];
    };

    // The fold chevron; folded, the count too, colored by the most urgent one.
    const fold = (a, subs) => {
      const sts = subs.map((s) => kidStatus(s.t, this.listed));
      const top = sts.reduce((m, s) => ((RANK[s] ?? 0) > (RANK[m] ?? 0) ? s : m), null);
      const open = !this.folded.has(a.address);
      return div()
        .id(`fold-${a.address}`)
        .h(18)
        .px(3)
        .gap(3)
        .flex()
        .items_center()
        .rounded(4)
        .text_size(11)
        .text_color(open ? t.dim : (t[top] ?? t.dim))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          open ? this.folded.add(a.address) : this.folded.delete(a.address);
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(11).flex_none())
        .when(!open, (el) => el.child(String(subs.length)));
    };

    // A row reads its detail: a tab someone named or the agent's own title, never an automatic tab
    // number unless two rows of one space would otherwise read the same.
    // Read the pane snapshot once: every host read copies the whole list into JS.
    const leads = leadPanes(panes());
    const tabs = new Map(spaces().flatMap(s => s.tabs).map(tab => [tab.id, tab]));
    const labels = new Map(list.map(a => {
      const tab = tabs.get(a.tab);
      const many = tabCounts.get(a.tab) > 1;
      return [a.address, tab ? title(many ? { ...tab, named: false } : tab, many ? a : leads.get(a.tab)) : (a.title || a.program?.name || "")];
    }));
    const label = (a) => labels.get(a.address);
    const detail = new Map(list.map(a => [a.address, /^\d+$/.test(label(a)) ? null : label(a)]));
    const seen = {};
    for (const a of list) { const k = `${a.space_name}\u0000${detail.get(a.address) ?? ""}`; seen[k] = (seen[k] ?? 0) + 1; }
    for (const a of list) {
      if (detail.get(a.address) == null && seen[`${a.space_name}\u0000`] > 1) detail.set(a.address, label(a));
    }

    const typeStyle = agentTypeStyle(shared(AGENT_TYPE_KEY));
    // The program's logo in a small dark disc on the pet's corner (the "badge" style).
    const badged = (el, a, size) => {
      const logo = typeStyle === "badge" && el ? icon(a.program, size <= RAIL_SPRITE ? 8 : 11, t.foreground) : null;
      if (!logo) return el;
      const d = size <= RAIL_SPRITE ? 13 : 17;
      return div().relative().child(el).child(div().absolute().right(-4).bottom(-3).size(d).rounded_full()
        .bg(t.popover).border(1).border_color(t.border).flex().items_center().justify_center().child(logo));
    };
    const row = (a, i, subs = []) => {
      const pic = icon(a.program, 16, t.foreground);
      const more = detail.get(a.address);
      const railPet = collapsed ? this.pet(a.address, a.status, RAIL_SPRITE, null) : null;
      if (railPet) {
        // The rail has room for the pet alone; its pose already says the status.
        return h_flex()
          .id(`ag-${a.address}`)
          .h(30)
          .mx(2)
          .rounded(6)
          .flex_none()
          .items_center()
          .justify_center()
          .when(a.focused, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .tooltip(`${label(a)} · ${a.program?.name ?? ""}`)
          .on_click(() => run("pane.focus", { pane: a.pane }))
          .when(Boolean(this.cast[a.address]), (el) => el.on_mouse_down("right", this.petSwapTarget(a.address)))
          .child(badged(railPet, a, RAIL_SPRITE));
      }
      if (collapsed) {
        return h_flex()
          .id(`ag-${a.address}`)
          .h(30)
          .mx(6)
          .px(2)
          .rounded(6)
          .flex_none()
          .items_center()
          .gap(4)
          .when(a.focused, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => run("pane.focus", { pane: a.pane }))
          .child(div().flex_1().min_w(0).whitespace_nowrap().text_right().text_color(a.focused ? t.foreground : t.muted).child(String(i + 1)))
          .child(h_flex().w(14).flex_none().items_center().justify_center().child(this.status(t, a, true)));
      }
      const when = this.since(a);
      const idle = a.status === "idle" && !a.focused;
      const isPinned = a.pinned;
      const pin = div()
        .id(`pin-${a.address}`)
        .flex_none()
        .p(2)
        .rounded(4)
        .text_color(t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip(isPinned ? "Unpin" : "Pin to the top")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          run("terminal.pin", { terminal: a.address, pinned: !isPinned });
          // The row moves away from under the pointer, and no hover-out comes.
          this.hovered = null;
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/${isPinned ? "pin-off" : "pin"}.svg`).size(13));
      // The row leads with its detail; the machine label (`vps/t7` -> "vps") is dropped.
      const name = more || a.program?.name || a.space_name || label(a);
      const p = this.cast?.[a.address];
      const stars = p && rarity(p.rarity)?.stars >= 3 ? "★".repeat(rarity(p.rarity).stars) + (p.shiny ? " ✦" : "") : p?.shiny ? "✦" : null;
      return h_flex()
        .id(`ag-${a.address}`)
        .px(6)
        .h(40)
        .flex_none()
        .rounded(8)
        .items_center()
        .gap(9)
        .when(a.focused, (el) => el.bg(t.selected))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_hover((on, cx) => {
          if (on) this.hovered = a.address;
          else if (this.hovered === a.address) this.hovered = null;
          cx.notify();
        })
        .on_click(() => run("pane.focus", { pane: a.pane }))
        .child(div().id(`pet-${a.address}`).flex_none().rounded(6).cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .when(Boolean(p), el => el.on_mouse_down("right", this.petSwapTarget(a.address))
            .tooltip(`${p.name} · ${rarity(p.rarity)?.name ?? p.rarity} · Right-click to swap`))
          .when(!p, el => el.tooltip("An egg: it hatches at your first prompt, when Herdr sees this agent go from waiting to working"))
          .on_click((_e, cx) => { cx.stop_propagation(); if (p) this.openCard(a.address); })
          .child(badged(this.pet(a.address, a.status, ROW_SPRITE, pic ?? div().size(16)), a, ROW_SPRITE)))
        .child(v_flex().flex_1().min_w(0).justify_center()
          .child(typeStyle === "inline"
            ? h_flex().w_full().min_w(0).gap(6).items_center()
              .child(icon(a.program, 13, t.muted) ?? div())
              .child(div().flex_1().min_w(0).truncate().text_color(idle ? t.muted : t.foreground).child(name))
            : div().min_w(0).truncate().text_color(idle ? t.muted : t.foreground).child(name))
          // "line": the program and how long ago, under the name, with the stars after them.
          .when(typeStyle === "line", (el) => el.child(h_flex().gap(5).items_center().text_size(11).text_color(t.dim)
            .child(icon(a.program, 11, t.dim) ?? div())
            .child(div().child([a.program?.name, when ? duration(now - when) : null].filter(Boolean).join(" · ")))
            .when(Boolean(stars), (el) => el.child(div().flex_none().text_size(10).text_color(rarity(p.rarity)?.color ?? t.dim).child(stars)))))
          .when(typeStyle !== "line" && Boolean(stars), el => el.child(div().text_size(10).line_height("12px").text_color(rarity(p.rarity)?.color ?? t.dim).child(stars))))
        .when(subs.length > 0, el => el.child(fold(a, subs)))
        .when(this.hovered === a.address, el => el.child(pin))
        .when(typeStyle === "right" && this.hovered !== a.address, (el) => el.child(icon(a.program, 13, t.dim) ?? div()))
        .when(typeStyle !== "line" && this.hovered !== a.address && Boolean(when), el => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(now - when))))
        .child(this.status(t, a, byPriority && !isPinned));
    };

    // Groups in list order: spaces (grouped) or priority sections. Agents of a
    // space are next to each other in agents(), so neighbours make a group.
    const groups = pinned.length ? [{ id: "pinned", label: "Pinned", status: null, members: pinned }] : [];
    for (const a of rest) {
      const r = rankOf(a) || RANK.idle;
      const id = byPriority ? `sec-${r}` : `sp-${a.space}`;
      if (groups.at(-1)?.id === id) groups.at(-1).members.push(a);
      else groups.push({ id, label: byPriority ? SECTION[r] : a.space_name || "", status: byPriority ? SECTION_STATUS[r] : null, members: [a] });
    }

    // A group's header; it folds the group. Folded, it says how many and the most urgent state.
    const header = (g) => {
      const open = !this.folded.has(g.id);
      const top = g.members.reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
      return h_flex()
        .id(g.id)
        .px(8)
        .pt(8)
        .h(30)
        .flex_none()
        .gap(6)
        .items_center()
        .text_size(11)
        .font_medium()
        .cursor_pointer()
        .hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => {
          open ? this.folded.add(g.id) : this.folded.delete(g.id);
          cx.notify();
        })
        .child(div().truncate().text_color(t[g.status] ?? t.dim).child(g.label))
        .when(byPriority || !open, (el) => el.child(div().text_color(t.dim).child(String(g.members.length))))
        .child(div().flex_1())
        .when(!open, (el) => el
          .when(!byPriority && top && top !== "idle", (el) => el.child(this.status(t, { status: top }, true)))
          .child(svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim)));
    };
    const rows = collapsed
      ? list.flatMap(withKids)
      : groups.flatMap((g) => [header(g), ...(this.folded.has(g.id) ? [] : g.members.flatMap(withKids))]);

    const view = v_flex()
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .border_t(1)
      .border_color(t.border)
      .text_size(13)
      .when(!collapsed, (el) =>
        el.child(
          h_flex()
            .px(16)
            .h(41)
            .pt(14)
            .pb(5)
            .flex_none()
            .items_center()
            .justify_between()
            .child(div().text_size(11.5).font_medium().text_color(t.dim).child("Agents"))
            .child(h_flex().gap(10).items_center()
              .child(div()
                .id("ag-dex")
                .text_size(12)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(() => this.openCollection())
                .tooltip("Pet collection")
                .child("✦"))
              .child(
              div()
                .id("ag-sort")
                .text_size(11)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(() => openOverlay({ mod: "pets", kind: "popup", width: 220, height: 300, props: { sortMenu: true } }))
                .tooltip(`Sort agents: ${sort.label}`)
                .child(svg(`mods/workspace-chrome/${sort.icon}.svg`).size(14)),
            )),
        ),
      )
      .when(list.length === 0 && !collapsed, (el) =>
        el.child(div().px(12).text_size(12).text_color(t.dim).child(allHidden
          ? "Agents are hidden on collapsed machines. Expand a machine to see them."
          : "No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.")),
      )
      .child(v_flex().id("ag-list").flex_1().min_h(0).px(collapsed ? 0 : 8).overflow_y_scrollbar().mode("always").children(rows))
      .when(collapsed, (el) =>
        el.child(
          h_flex()
            .h(28)
            .items_center()
            .justify_center()
            .child(
              div()
                .id("collapse")
                .text_size(13)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(toggleSidebar)
                .child("»"),
            ),
        ),
      );
    this.writeWanted(cx);
    return view;
  }
}
