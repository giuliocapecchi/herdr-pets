// Shapes for painted layers, and the holographic look of shiny pets: a rainbow (the card's frame and
// behind the pet) and a sheen of diagonal light that slides across. `window` is the GPUI window
// global (paint_path). Painted paths aren't clipped by a parent's rounded corners, so every layer
// that reaches a corner is drawn with that corner's radius itself.
import { div, svg, PathBuilder, Background } from "gpui-kit";

export const RAINBOW = ["#ff6b9d", "#ffd36b", "#7dffb0", "#6bd5ff", "#b98bff", "#ff6b9d"];
const SHEEN_SLIDE = 160;
const SHEEN_PERIOD = 5200;

const layer = (el) => el.absolute().top(0).left(0).size_full();

// A w×h rectangle at x, in pixels, with corner radii [top-left, top-right, bottom-right, bottom-left].
export function rounded(x, w, h, [tl, tr, br, bl] = [0, 0, 0, 0]) {
  const b = PathBuilder.fill().move_to(x + tl, 0).line_to(x + w - tr, 0);
  if (tr) b.arc_to(tr, tr, 0, false, true, x + w, tr);
  b.line_to(x + w, h - br);
  if (br) b.arc_to(br, br, 0, false, true, x + w - br, h);
  b.line_to(x + bl, h);
  if (bl) b.arc_to(bl, bl, 0, false, true, x, h - bl);
  b.line_to(x, tl);
  if (tl) b.arc_to(tl, tl, 0, false, true, x + tl, 0);
  return b.close().build();
}

// A w×h box filled with the rainbow, its corners rounded by `radii`. GPUI gradients have two
// colours, so it is five bands side by side, each a gradient to the next.
export function rainbow(w, h, [tl, tr, br, bl] = [0, 0, 0, 0], opacity = 1) {
  const n = RAINBOW.length - 1, bw = w / n;
  return RAINBOW.slice(0, n).reduce((el, c, i) => {
    const radii = [i === 0 ? tl : 0, i === n - 1 ? tr : 0, i === n - 1 ? br : 0, i === 0 ? bl : 0];
    // Opaque, each band overlaps the next by a pixel so no seam shows; see-through, an overlap
    // would itself show as a brighter line, so the bands only touch.
    const path = rounded(i * bw, bw + (i < n - 1 && opacity === 1 ? 1 : 0), h, radii);
    return el.child(layer(window.paint_path(path, Background.linear_gradient(90, c, RAINBOW[i + 1]).opacity(opacity))));
  }, layer(div()));
}

// Stripes of light wider than the box, sliding left and right inside it (the parent clips the
// sides). It starts `inset` px down, below the rounded top corners. Runs only while shown.
export function sheen(width, height, inset = 0, { color = "#ffffff", stripe = 6, gap = 22, opacity = 0.16, period = SHEEN_PERIOD } = {}) {
  return div().absolute().top(inset).left(-SHEEN_SLIDE).w(width + SHEEN_SLIDE).h(height - inset)
    .loop("left", { from: -SHEEN_SLIDE, to: 0, period, easing: "ease-in-out" })
    .child(layer(window.paint_path(rounded(0, width + SHEEN_SLIDE, height - inset), Background.pattern_slash(color, stripe, gap).opacity(opacity))));
}

// The round × that closes a card or the collection, on a dark disc so it reads on any hero.
export function closeButton(id, onClose, color = "#e8eaf2") {
  return div().id(id).absolute().top(10).right(10).size(28).rounded_full().bg("#0f1117").opacity(0.8)
    .flex().items_center().justify_center().cursor_pointer().hover((el) => el.opacity(1)).tooltip("Close")
    .on_click((_e, cx) => { cx.stop_propagation(); onClose(); })
    .child(svg("mods/workspace-chrome/x.svg").size(14).text_color(color));
}

// Where the effects sit, as shares of the hero.
const MOTES = [[0.19, 6, 3600], [0.33, 4, 4000], [0.48, 6, 4400], [0.62, 4, 4800], [0.76, 6, 5200]];
const TWINKLES = [[0.14, 0.2, 6], [0.8, 0.15, 4], [0.1, 0.6, 4], [0.86, 0.64, 6], [0.24, 0.84, 4], [0.72, 0.82, 4]];

// What moves behind a pet in its card or the collection: Epic, an aura that breathes and motes of
// light drifting up and down; Legendary, slow beams of gold and sparkles that twinkle; shiny, the
// rainbow and its sheen, and the motes and sparkles in rainbow colours. Common to Rare stay still.
// Everything here goes behind the pet; it animates only while the card or the page is open.
export function heroFx(p, r, w, h, radii) {
  const c = r.card, top = Math.max(radii[0], radii[1]), out = [];
  const colors = p.shiny ? RAINBOW.slice(0, 5) : null;
  if (p.rarity === "epic") {
    out.push(layer(div()).loop("opacity", { from: 0.3, to: 1, period: 3200 })
      .child(layer(window.paint_path(rounded(0, w, h, radii), Background.linear_gradient(180, r.color, c.hero).opacity(0.6)))));
  }
  if (p.rarity === "legendary") out.push(sheen(w, h, top, { color: p.shiny ? "#ffffff" : c.hi, stripe: 10, gap: 46, opacity: 0.3, period: 7000 }));
  if (p.shiny) out.push(rainbow(w, h, radii, 0.3), sheen(w, h, top));
  if (p.rarity === "epic") {
    MOTES.forEach(([x, size, period], i) => out.push(div().absolute().left(Math.round(x * w)).top(h - 16).size(size)
      .bg(colors ? colors[i] : i % 2 ? c.hi : r.color)
      .loop("top", { from: h - 16, to: top + 12, period, easing: "linear" })
      .loop("opacity", { from: 0, to: 1, period: period / 2 })));
  }
  if (p.rarity === "legendary") {
    TWINKLES.forEach(([x, y, size], i) => out.push(div().absolute().left(Math.round(x * w)).top(Math.round(y * h)).size(size)
      .bg(colors ? colors[i % 5] : i % 2 ? c.hi : "#ffffff")
      .loop("opacity", { from: 0.1, to: 1, period: 1600 + i * 250 })));
  }
  return out;
}
