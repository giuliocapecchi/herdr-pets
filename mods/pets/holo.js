// The holographic look of shiny pets: a rainbow (for the card's frame and behind the pet) and a
// sheen of diagonal light that slides across. `window` is the GPUI window global (paint_path).
import { div, PathBuilder, Background } from "gpui-kit";

export const RAINBOW = ["#ff6b9d", "#ffd36b", "#7dffb0", "#6bd5ff", "#b98bff", "#ff6b9d"];
const SHEEN_SLIDE = 160;
const SHEEN_PERIOD = 5200;

const band = (x0, x1) => PathBuilder.fill().move_to(`${x0}%`, "0%").line_to(`${x1}%`, "0%").line_to(`${x1}%`, "100%").line_to(`${x0}%`, "100%").close().build();
const layer = (el) => el.absolute().top(0).left(0).size_full();

// GPUI gradients have two colours: the rainbow is five bands side by side, each a gradient to the next.
export function rainbow(opacity = 1) {
  const n = RAINBOW.length - 1, w = 100 / n;
  return RAINBOW.slice(0, n).reduce((el, c, i) => el.child(layer(window.paint_path(
    band(i * w, (i + 1) * w + (i < n - 1 ? 0.5 : 0)), Background.linear_gradient(90, c, RAINBOW[i + 1]).opacity(opacity)))), layer(div()));
}

// Stripes of light wider than the box, sliding left and right inside it (the parent clips).
// It runs only while a shiny card or tile is on screen.
export function sheen(width, height) {
  return div().absolute().top(0).left(-SHEEN_SLIDE).w(width + SHEEN_SLIDE).h(height)
    .loop("left", { from: -SHEEN_SLIDE, to: 0, period: SHEEN_PERIOD, easing: "ease-in-out" })
    .child(layer(window.paint_path(band(0, 100), Background.pattern_slash("#ffffff", 6, 22).opacity(0.16))));
}
