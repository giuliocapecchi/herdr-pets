// The pet card: a popup with the pet big, its rarity, looks, stats and line.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { species, rarity, HATS, EYES, STATS } from "./sprites.js";

const RARITY_COLOR = { common: "#9aa3b4", uncommon: "#5fbf70", rare: "#5f9bff", epic: "#b47bf0", legendary: "#f0b43a" };
const BAR = 150;

const line = (t, label, value) => h_flex().gap(8).text_size(12)
  .child(div().w(64).flex_none().text_color(t.dim).child(label))
  .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(value));

// sprite(p, status, size): the pet's animated frames, or null while they're being written.
export function petCard(t, props, cast, agents, sprite) {
  const address = props.petCard;
  const p = cast[address];
  const box = v_flex().size_full().bg(t.popover).p(14).gap(10).text_size(13);
  if (!p || !species(p.species)) return box.child(div().text_color(t.muted).child("This pet has left: its agent is gone."));
  const sp = species(p.species), r = rarity(p.rarity), color = RARITY_COLOR[p.rarity] ?? t.accent;
  const status = agents.find((a) => a.address === address)?.status ?? "idle";
  return box
    .border_t(3).border_color(color)
    .child(h_flex().justify_between().items_center()
      .child(div().text_size(12).font_bold().text_color(color).child(`${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}  ${r.name.toUpperCase()}`))
      .when(p.shiny, (el) => el.child(div().px(6).rounded(4).border(1).border_color(color).text_size(11).text_color(color).child("✦ shiny"))))
    .child(h_flex().justify_center().items_center().h(108).rounded(8).bg(t.surface).child(sprite(p, status, 96) ?? div().text_color(t.dim).child("…")))
    .child(v_flex().gap(1)
      .child(div().text_size(20).font_bold().text_color(t.foreground).child(p.name))
      .child(div().text_size(12).text_color(t.muted).child(`${sp.name} · ${r.weight}% of agents`)))
    .child(v_flex().gap(3)
      .child(line(t, "Eyes", `${EYES[p.eyes]?.glyph ?? ""} ${EYES[p.eyes]?.name ?? p.eyes}`))
      .child(line(t, "Hat", p.hat ? HATS[p.hat]?.name ?? p.hat : "none")))
    .child(v_flex().gap(4).children(STATS.map((s, i) => h_flex().gap(8).items_center().text_size(11)
      .child(div().w(78).flex_none().text_color(t.dim).child(s))
      .child(div().w(BAR).h(6).flex_none().rounded(3).bg(t.border)
        .child(div().h(6).rounded(3).w(Math.round(BAR * Math.min(100, p.stats[i]) / 100)).bg(i === p.peak ? t.foreground : color)))
      .child(div().w(24).text_right().text_color(t.muted).child(String(p.stats[i]))))))
    .child(div().pt(6).border_t(1).border_color(t.border).text_size(12.5).text_color(t.muted).child(`“${sp.quip}”`));
}
