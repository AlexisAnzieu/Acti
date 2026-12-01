// The train as a throttle lever: hold it to the right to go down the page, to
// the left to go back up. The further it is pulled, the faster it goes.

/** Pixels of hand tremor to ignore before moving. */
const DEAD_ZONE = 6;
/** Pull that gives full speed. */
const FULL_PULL = 150;
/** Pixels per second. */
const MIN_SPEED = 50;
const MAX_SPEED = 1800;

export type Throttle = {
  /** Whether the train is being held. */
  held: boolean;
  /** Current pull, in pixels: negative to the left. */
  pull: number;
  /** How far the page must scroll during the elapsed milliseconds. */
  advance: (elapsed: number) => number;
  dispose: () => void;
};

export const createThrottle = (handle: HTMLElement, onChange: () => void): Throttle => {
  let pointer: number | null = null;
  let startX = 0;
  let reach = { left: FULL_PULL, right: FULL_PULL };
  let remainder = 0;

  const throttle: Throttle = {
    held: false,
    pull: 0,
    advance: (elapsed) => {
      const distance = Math.abs(throttle.pull) - DEAD_ZONE;
      if (!throttle.held || distance <= 0) {
        remainder = 0;
        return 0;
      }
      const side = throttle.pull < 0 ? "left" : "right";
      const strength = Math.min(1, distance / Math.max(1, reach[side] - DEAD_ZONE));
      const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.pow(strength, 1.7);
      // Browsers may round scroll positions: keep the decimals for later.
      remainder += (Math.sign(throttle.pull) * speed * elapsed) / 1000;
      const whole = Math.trunc(remainder);
      remainder -= whole;
      return whole;
    },
    dispose: () => {
      handle.removeEventListener("pointerdown", onDown);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onRelease);
      handle.removeEventListener("pointercancel", onRelease);
      handle.removeEventListener("lostpointercapture", onRelease);
    },
  };

  function onDown(event: PointerEvent) {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    startX = event.clientX;
    // Full speed must stay within reach when the train is held near an edge.
    const room = (space: number) => Math.min(FULL_PULL, Math.max(40, space - 12));
    reach = { left: room(startX), right: room(window.innerWidth - startX) };
    handle.setPointerCapture(pointer);
    throttle.held = true;
    throttle.pull = 0;
    remainder = 0;
    handle.dataset.held = "";
    // No text selection while dragging. Touch: scrolling is left to
    // `touch-action`, so that a vertical swipe still scrolls the page.
    if (event.pointerType === "mouse") event.preventDefault();
    onChange();
  }

  function onMove(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    throttle.pull = Math.max(-reach.left, Math.min(reach.right, event.clientX - startX));
    if (Math.abs(throttle.pull) > DEAD_ZONE) {
      handle.dataset.direction = throttle.pull < 0 ? "up" : "down";
      handle.dataset.used = "";
    } else delete handle.dataset.direction;
    onChange();
  }

  function onRelease(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    throttle.held = false;
    throttle.pull = 0;
    delete handle.dataset.held;
    delete handle.dataset.direction;
    onChange();
  }

  handle.addEventListener("pointerdown", onDown);
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", onRelease);
  handle.addEventListener("pointercancel", onRelease);
  handle.addEventListener("lostpointercapture", onRelease);

  return throttle;
};
