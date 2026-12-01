// Shapes for painted layers, and the holographic look of shiny pets: a rainbow (the card's frame and
// behind the pet) and a sheen of diagonal light that slides across. `window` is the GPUI window
// global (paint_path). Painted paths aren't clipped by a parent's rounded corners, so every layer
// that reaches a corner is drawn with that corner's radius itself.
import { div, PathBuilder, Background } from "gpui-kit";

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
    // Each band overlaps the next by a pixel, so no seam shows between them.
    const path = rounded(i * bw, bw + (i < n - 1 ? 1 : 0), h, radii);
    return el.child(layer(window.paint_path(path, Background.linear_gradient(90, c, RAINBOW[i + 1]).opacity(opacity))));
  }, layer(div()));
}

// Stripes of light wider than the box, sliding left and right inside it (the parent clips the
// sides). It starts `inset` px down, below the rounded top corners. Runs only while shown.
export function sheen(width, height, inset = 0) {
  return div().absolute().top(inset).left(-SHEEN_SLIDE).w(width + SHEEN_SLIDE).h(height - inset)
    .loop("left", { from: -SHEEN_SLIDE, to: 0, period: SHEEN_PERIOD, easing: "ease-in-out" })
    .child(layer(window.paint_path(rounded(0, width + SHEEN_SLIDE, height - inset), Background.pattern_slash("#ffffff", 6, 22).opacity(0.16))));
}
