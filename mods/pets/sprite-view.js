// A pet on screen: its two frames as images, swapped with a native opacity loop (no timers, no re-render).
import { div, image } from "gpui-kit";

// Loops only ease; swinging far past 0..1 makes the opacity cross over in about one frame, a crisp swap.
const SWAP_LOW = -6;
const SWAP_HIGH = 7;
const PERIOD = { work: 800, blocked: 700 };

export const poseOf = (status) => status === "working" ? "work" : status === "blocked" ? "blocked" : status === "done" ? "done" : "idle";

// frames: the two image paths (relative to the app home) of the pose.
// Idle and done can last for hours, so those pets are one still image: a loop redraws the whole
// window about 30 times a second while it's shown. Working and needs-you pets move.
export const framesOf = (pose) => pose === "idle" || pose === "done" ? [0] : [0, 1];
export function petImage(frames, pose, size) {
  const still = (path) => image(path).w(size).h(size).flex_none();
  if (frames.length === 1) return still(frames[0]);
  // Both frames stacked in one box; each is shown for half the period, in turn.
  const shown = (i) => ({ from: i ? SWAP_LOW : SWAP_HIGH, to: i ? SWAP_HIGH : SWAP_LOW, period: PERIOD[pose], easing: "linear" });
  return frames.reduce((box, path, i) => box.child(still(path).absolute().top(0).left(0).loop("opacity", shown(i))),
    div().relative().size(size).flex_none());
}
