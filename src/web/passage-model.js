// Passing from one scale's map to another's (pure). The map that was there grows and fades as the reader sails
// closer into an island, or shrinks and fades as they sail back out, while the new one settles into its framing
// from the same direction: one movement through the water, where a swap would be two unrelated pictures.

export const PASSAGE_MS = 240;
const LEAN = 0.1; // how far, as a share of the scale, each picture leans into the movement

/** 1 sailing closer (the new path is deeper), -1 sailing out, 0 between scales of one depth. */
export function headingOf(fromPath, toPath) {
  return Math.sign(toPath.length - fromPath.length);
}

/** The leaving picture at `now`: its alpha, and its size about the point the reader is passing through. */
export function passageAt({ start, heading }, now) {
  const t = Math.min(1, Math.max(0, (now - start) / PASSAGE_MS));
  const eased = 1 - (1 - t) ** 3;
  return { alpha: 1 - eased, scale: 1 + heading * LEAN * eased, done: t >= 1 };
}

/** Where the camera stands as a scale opens: `home`, a lean short of it about the screen point `at` (past it, sailing out). */
export function arriveFrom(home, heading, at) {
  const k = 1 - heading * LEAN;
  return { x: at.x + (home.x - at.x) * k, y: at.y + (home.y - at.y) * k, scale: home.scale * k };
}
