// The overlays this mod opens on itself: a pet's card, the swap menu, the collection and the pets
// menu (the collection and the agent type). Each is a copy of the mod opened with its own prop
// (parts.js), which main.js hands here.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { agents, machines, shared, setShared, openOverlay, closeOverlay, props, window, notify, appHome, readTextFile } from "herdr";
import { validPet, heldBy } from "./roll.js";
import { SPECIES, HATS, rarity } from "./sprites.js";
import { petCard, POPUP_W, POPUP_H } from "./card.js";
import { animates } from "./holo.js";
import { collectionPage } from "./collection-view.js";
import { poseOf } from "./sprite-view.js";
import { SpriteCache } from "./sprite-cache.js";
import { AGENT_TYPE_KEY, AGENT_TYPE_STYLES, agentTypeStyle } from "./options.js";
import { parseCollection, assignedIds, swapChoices, swapVersions, restorePet, placePet, COLLECTION_PATH } from "./collection.js";
import { checkSettings, makeClient, readSettings, SERVER_KEY } from "./server.js";
import { CAST_KEY, PLACED_KEY, overlayOf } from "./parts.js";

const DEX_RELOAD_MS = 10000;
const SWAP_ROW_H = 45;
const SWAP_LIST_MAX_H = 5 * SWAP_ROW_H;

export const isPetOverlay = (options) => overlayOf(options) !== null;

export function openCollection() {
  // Every shown copy hears the palette command at once: only the first opens the page.
  if (Date.now() - (globalThis.__petsDexAt ?? 0) < 300) return;
  globalThis.__petsDexAt = Date.now();
  openOverlay({ mod: "pets", kind: "dialog", width: 980, height: 640, frame: "none", props: { collection: true } });
}

export const openCard = (address) =>
  openOverlay({ mod: "pets", kind: "popup", width: POPUP_W, height: POPUP_H, frame: "none", props: { petCard: address } });

export const openSwap = (address) =>
  openOverlay({ mod: "pets", kind: "popup", width: 320, height: 296, props: { petSwap: address } });

// "Pets: connect to a server": every shown copy hears the command, only the first opens it.
export function openServerSettings() {
  if (Date.now() - (globalThis.__petsServerDlgAt ?? 0) < 300) return;
  globalThis.__petsServerDlgAt = Date.now();
  openOverlay({ mod: "pets", kind: "dialog", width: 460, height: 330, props: { serverSettings: true } });
}

export const openPetsMenu = () =>
  openOverlay({ mod: "pets", kind: "popup", width: 220, height: 230, props: { petsMenu: true } });

export class PetOverlay {
  // cx: the copy's AsyncContext from init().
  constructor(options, cx) {
    this.kind = overlayOf(options);
    this.cx = cx;
    this.sprites = new SpriteCache(cx);
    this.reads = 0;
    // The card retries frames that failed to write on the same 30 s redraw as the list.
    if (this.kind === "petCard") cx.timer.every(30000, (cx) => cx.notify());
    if (this.kind === "petSwap" || this.kind === "collection") this.loadCollection(cx);
    if (this.kind === "serverSettings") this.initSettings(cx);
    if (this.kind === "collection") {
      this.dex = { species: null, id: null };
      // Re-read while open, to show pets met meanwhile; not while the window is hidden.
      cx.timer.every(DEX_RELOAD_MS, (cx) => { if (window()?.visible !== false) this.loadCollection(cx); });
    }
  }

  render(t) {
    switch (this.kind) {
      case "petCard": return this.card(t);
      case "petSwap": return this.swapMenu(t, props().petSwap);
      case "collection": return this.collection();
      case "serverSettings": return this.settingsDialog(t);
      default: return this.menu(t);
    }
  }

  // Epic motes move by time: while one is shown, redraw about 15 times a second.
  tick(pet) {
    if (!animates(pet) || this.ticking) return;
    this.ticking = true;
    this.cx.timer.after(66, (cx) => { this.ticking = false; cx.notify(); });
  }

  card(t) {
    const cast = shared(CAST_KEY) ?? {};
    this.tick(cast[props().petCard]);
    return petCard(t, props(), cast, agents(), (p, status, size) => this.sprites.sprite(p, poseOf(status), size),
      (name, make) => this.sprites.fx(name, make));
  }

  collection() {
    const cast = shared(CAST_KEY) ?? {};
    const live = assignedIds(cast, heldBy(agents().map((a) => a.address), machines()));
    return collectionPage({ col: this.col, error: this.colError, state: this.dex, live,
      sprite: (p, pose, size) => this.sprites.sprite(p, pose, size),
      pick: (species, id) => { this.dex = { species, id }; }, close: () => closeOverlay(props().overlay),
      fx: (name, make) => this.sprites.fx(name, make), shown: (pet) => this.tick(pet) });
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

  // On a pet: swap it. On an egg queued for the server's pull: give it a pet instead (the pull stays).
  // A species met in more than one look has a button that lists them all (this.swapSpecies).
  swapMenu(t, address) {
    const cast = shared(CAST_KEY) ?? {};
    const egg = !validPet(cast[address]);
    const of = SPECIES.find((s) => s.id === this.swapSpecies);
    const out = heldBy(agents().map((a) => a.address), machines());
    const choices = !this.col || this.colError ? [] : of ? swapVersions(this.col, of.id, cast, out) : swapChoices(this.col, cast, out);
    const title = egg ? "Give this egg a pet" : "Swap pet";
    const menu = v_flex().w_full().p(5).bg(t.popover)
      .child(of
        ? h_flex().id("swap-back").px(8).pt(4).pb(6).gap(6).flex_none().items_center().rounded(7).cursor_pointer().hover((el) => el.bg(t.hover))
          .on_click((_e, cx) => { this.swapSpecies = null; cx.notify(); })
          .child(svg("mods/workspace-chrome/chevron-left.svg").size(12).flex_none().text_color(t.dim))
          .child(div().text_size(12).font_semibold().text_color(t.foreground).child(`${title} · ${of.name}`))
        : div().px(8).pt(4).pb(6).flex_none().text_size(12).font_semibold().text_color(t.foreground).child(title));
    const message = this.colError ? "Can't read the pet collection."
      : !this.col ? "Loading the collection…"
      : choices.length === 0 ? "No pets in the collection yet." : null;
    if (message) return menu.child(div().px(8).py(6).text_size(12).text_color(t.dim).child(message));

    // A scroll area needs an explicit height inside a content-sized popup.
    return menu.child(v_flex().id(`pet-swap-list-${of?.id ?? "all"}`).h(Math.min(choices.length * SWAP_ROW_H, SWAP_LIST_MAX_H)).flex_none().overflow_y_scrollbar()
      .children(choices.map(({ pet, assigned, versions }) => {
        const tier = rarity(pet.rarity);
        const species = SPECIES.find((s) => s.id === pet.species);
        // Among the versions of one species, the hat tells more than the species' name.
        const detail = of ? HATS[pet.hat]?.name ?? "No hat" : species.name;
        return h_flex().id(`swap-${pet.id}`).h(SWAP_ROW_H).flex_none().px(8).gap(8).items_center().rounded(7)
          .when(!assigned, (el) => el.cursor_pointer().hover((el) => el.bg(t.hover)).on_click(() => {
            const now = shared(CAST_KEY) ?? {};
            const live = agents().map((a) => a.address);
            const held = heldBy(live, machines());
            const next = egg ? placePet(now, address, pet, held) : restorePet(now, address, pet, held);
            if (next && live.includes(address)) {
              // A pet already met isn't born: every list copy shows it without the hatch.
              if (egg) setShared(PLACED_KEY, { ...(shared(PLACED_KEY) ?? {}), [address]: Date.now() });
              setShared(CAST_KEY, next);
            }
            else notify({ title: "Pets", body: "This pet swap is no longer available.", level: "error" });
            closeOverlay(props().overlay);
          }))
          .child(div().size(24).flex_none().when(assigned, (el) => el.opacity(0.45)).child(this.sprites.sprite(pet, "plain", 24) ?? div()))
          .child(v_flex().flex_1().min_w(0)
            .child(div().truncate().text_size(13).text_color(assigned ? t.muted : t.foreground).child(pet.name))
            .child(div().truncate().text_size(11).text_color(t.dim).child(assigned ? `${detail} · Already assigned` : detail)))
          .child(div().flex_none().text_size(11).text_color(assigned ? t.dim : tier.color).child(`${tier.name}${pet.shiny ? " ✦" : ""}`))
          .when(versions > 1, (el) => el.child(h_flex().id(`versions-${pet.species}`).h(26).px(5).gap(2).flex_none().items_center().rounded(6)
            .text_size(11).text_color(t.dim).cursor_pointer().hover((el) => el.bg(t.selected)).tooltip(`All ${versions} versions of ${species.name}`)
            .on_click((_e, cx) => { cx.stop_propagation(); this.swapSpecies = pet.species; cx.notify(); })
            .child(String(versions)).child(svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim))));
      })));
  }

  // "Pets: connect to a server": the address and the token. Saved only once the server has
  // accepted the token, so a typo never leaves eggs waiting on a server that will refuse them.
  initSettings(cx) {
    const saved = readSettings(shared(SERVER_KEY));
    this.url = InputState.new({ value: saved?.url ?? "", placeholder: "https://…/pets" });
    this.token = InputState.new({ value: saved?.token ?? "", placeholder: "pets_…" });
    this.token.set_masked(true);
    for (const input of [this.url, this.token]) input.on("submit", () => this.saveSettings(cx));
    this.url.focus();
    this.result = null;
  }

  saveSettings(cx) {
    let s;
    try { s = checkSettings(this.url.value(), this.token.value()); } catch (e) { this.result = { error: true, text: e.message }; cx.notify(); return; }
    this.result = { error: false, text: "Checking with the server…" };
    cx.notify();
    cx.spawn(async (cx) => {
      const r = await makeClient({ ...s, fetch }).collection();
      if (!r.ok && r.kind !== "question") {
        this.result = { error: true, text: r.message };
      } else {
        setShared(SERVER_KEY, s);
        this.result = { error: false, text: r.ok ? `Connected: ${r.pets.length} pets on the server. New eggs hatch with its pulls.`
          : "Connected. Answer the question about your collection on the Pets page: until then eggs wait." };
        notify({ title: "Pets", body: "Connected to the Pets server: new pets come from its pulls.", level: "info" });
      }
      cx.notify();
    });
  }

  settingsDialog(t) {
    const label = (text) => div().pt(12).pb(6).text_size(11.5).text_color(t.dim).child(text);
    const field = (state) => Input.new(state).h(34).px(10).rounded(8).border_1().border_color(t.input).bg(t.background).text_size(12.5).text_color(t.foreground);
    const button = (id, text, primary, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
      .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().w_full().p(18).bg(t.popover).text_color(t.foreground)
      .child(div().text_size(15).font_semibold().child("Connect to a Pets server"))
      .child(div().pt(6).text_size(12).text_color(t.dim).child("The server draws your pets: an egg hatches when it gives a pull. Make the token on the Pets page (Collega Herdr). Only the token is sent."))
      .child(label("Server address"))
      .child(field(this.url))
      .child(label("Token"))
      .child(field(this.token))
      .when(Boolean(this.result), (el) => el.child(div().pt(10).text_size(12).text_color(this.result.error ? t.blocked : t.dim).child(this.result.text)))
      .child(h_flex().pt(16).gap(8).justify_end()
        .child(button("pets-server-close", "Close", false, () => closeOverlay(props().overlay)))
        .child(button("pets-server-save", "Connect", true, (_e, cx) => this.saveSettings(cx))));
  }

  // The ✦ menu of the list's heading: the collection, and how every copy shows the agent type.
  menu(t) {
    const on = agentTypeStyle(shared(AGENT_TYPE_KEY));
    const item = (id, label, action, checked = false) => h_flex().id(id).h(31).px(8).gap(9).rounded(7).items_center()
      .text_color(t.foreground).hover((el) => el.bg(t.hover)).on_click(action)
      .child(div().flex_1().child(label))
      .when(checked, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)));
    return v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
      .child(item("pets-collection", "✦  Collection", () => { closeOverlay(props().overlay); openCollection(); }))
      .child(div().mx(8).my(5).h(1).bg(t.border))
      .child(div().px(8).pt(2).pb(6).text_size(11).text_color(t.dim).child("Show the agent type"))
      .children(AGENT_TYPE_STYLES.map((s) => item(`type-${s.id}`, s.label, () => {
        setShared(AGENT_TYPE_KEY, s.id);
        closeOverlay(props().overlay);
      }, s.id === on)));
  }
}
