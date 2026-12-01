// The pet card: a popup in the rarity's colours, with the pet big, its name and species,
// its five stats as a pentagon and its species' line.
import { div, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { species, rarity, STATS } from "./sprites.js";
import { peakOf, validPet } from "./roll.js";
import { radar } from "./radar.js";
import { rainbow, rounded, heroFx, closeButton } from "./holo.js";
import { closeOverlay } from "herdr";

// The popup is 264×420; inside the 2px frame the card is 260 wide with 12px corners. The pet is
// drawn at a whole multiple of its 24px grid (PET), so every pixel of it is the same size.
const CARD_W = 264, CARD_H = 420, INNER_W = 260, HERO_H = 140, PET = 96, TOP = [12, 12, 0, 0];

// window here is the GPUI window global (paint_path), not herdr's window state.
// The pentagon's box, and where its centre and outer ring sit in it.
const RW = 200, RH = 136, CX = 100, CY = 75, R = 54;
// Each stat's label, just past its corner: [left, top, width, align].
const LABELS = [[50, 4, 100, "center"], [156, 52, 70, "left"], [92, 122, 80, "center"], [28, 122, 80, "center"], [-26, 52, 70, "right"]];

const pct = ([x, y]) => [`${(x / RW) * 100}%`, `${(y / RH) * 100}%`];
const polygon = (builder, points) => {
  const [first, ...rest] = points.map(pct);
  rest.reduce((b, p) => b.line_to(...p), builder.move_to(...first));
  return builder.close().build();
};
const layer = (el) => el.absolute().top(0).left(0).size_full();

function stats(p, r) {
  const c = r.card, peak = peakOf(p.stats), { shape, outer, inner } = radar(p.stats, CX, CY, R);
  const box = div().relative().w(RW).h(RH).flex_none()
    .child(layer(window.paint_path(polygon(PathBuilder.fill(), outer), c.web)))
    .child(layer(window.paint_path(polygon(PathBuilder.stroke(1), outer), c.grid)))
    .child(layer(window.paint_path(polygon(PathBuilder.stroke(1), inner), c.grid)))
    .child(layer(window.paint_path(polygon(PathBuilder.fill(), shape), Background.solid(r.color).opacity(0.45))))
    .child(layer(window.paint_path(polygon(PathBuilder.stroke(2), shape), c.hi)));
  return LABELS.reduce((b, [left, top, w, align], i) => {
    const top_stat = i === peak;
    const label = div().absolute().left(left).top(top).w(w).text_size(10)
      .text_color(top_stat ? c.hi : c.label).child(top_stat ? `${STATS[i]} ${p.stats[i]}` : STATS[i]);
    return b.child((align === "center" ? label.text_center() : align === "right" ? label.text_right() : label).when(top_stat, (el) => el.font_weight(800)));
  }, box);
}

// sprite(p, status, size): the pet's animated frames, or null while they're being written.
export function petCard(t, props, cast, agents, sprite) {
  const address = props.petCard;
  const p = cast[address];
  if (!validPet(p)) {
    return v_flex().size_full().bg(t.popover).rounded(14).border(1).border_color(t.border).p(14).text_size(13)
      .child(div().text_color(t.muted).child("This pet has left: its agent is gone."));
  }
  const sp = species(p.species), r = rarity(p.rarity), c = r.card;
  const status = agents.find((a) => a.address === address)?.status ?? "idle";
  const pill = (text, bg, fg) => div().px(10).py(3).rounded_full().bg(bg).text_color(fg).text_size(11).font_weight(800).child(text);
  // Behind the pet, its rarity's effects (holo.js): Epic and Legendary move, shiny is holographic.
  const hero = div().relative().w_full().h(HERO_H).flex_none().overflow_hidden()
    .child(layer(window.paint_path(rounded(0, INNER_W, HERO_H, TOP), Background.linear_gradient(180, c.light, c.hero))))
    .children(heroFx(p, r, INNER_W, HERO_H, TOP))
    .child(h_flex().relative().size_full().justify_center().items_center()
      .child(sprite(p, status, PET) ?? div().text_color(c.label).child("…")))
    .child(div().absolute().top(12).left(12).child(pill("★".repeat(r.stars), r.color, c.bg)))
    .when(p.shiny, (el) => el.child(div().absolute().top(12).right(46).child(pill("✦ shiny", "#fff3c4", "#22163a"))))
    .child(closeButton("card-close", () => closeOverlay(props.overlay), c.ink));
  const body = v_flex().relative().w(INNER_W + (p.shiny ? 0 : 4)).h(CARD_H - (p.shiny ? 4 : 0)).flex_none().bg(c.bg).rounded(p.shiny ? 12 : 14).overflow_hidden().text_color(c.ink)
    .when(!p.shiny, (el) => el.border(2).border_color(r.color))
    .child(hero)
    .child(h_flex().justify_between().items_center().px(16).pt(12)
      .child(div().text_size(20).font_weight(800).truncate().child(p.name))
      .child(div().px(10).py(3).rounded_full().border(1).border_color(r.color).bg(c.web)
        .text_color(c.hi).text_size(11).font_weight(700).child(sp.name)))
    .child(h_flex().justify_center().pt(4).child(stats(p, r)))
    .child(div().mx(12).mt_auto().mb(12).px(12).py(9).rounded(10).bg(c.web).text_size(12).italic().child(`“${sp.quip}”`));
  // A shiny's frame is the rainbow itself, 2px around the card.
  return p.shiny ? div().relative().w(CARD_W).h(CARD_H).flex_none().rounded(14).overflow_hidden().p(2).child(rainbow(CARD_W, CARD_H, [14, 14, 14, 14])).child(body) : body;
}
