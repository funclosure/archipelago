import { expect, test } from "bun:test";
import { PASSAGE_MS, arriveFrom, headingOf, passageAt } from "../../src/web/passage-model.js";

test("the heading follows the depth of the path", () => {
  expect(headingOf([], ["a"])).toBe(1);
  expect(headingOf(["a", "b"], [])).toBe(-1);
  expect(headingOf(["a"], ["b"])).toBe(0);
});

test("the leaving picture starts whole and ends gone, growing inward and shrinking outward", () => {
  const start = 1000;
  expect(passageAt({ start, heading: 1 }, start)).toEqual({ alpha: 1, scale: 1, done: false });
  const half = passageAt({ start, heading: 1 }, start + PASSAGE_MS / 2);
  expect(half.alpha).toBeGreaterThan(0);
  expect(half.alpha).toBeLessThan(1);
  expect(half.scale).toBeGreaterThan(1);
  expect(passageAt({ start, heading: -1 }, start + PASSAGE_MS / 2).scale).toBeLessThan(1);
  expect(passageAt({ start, heading: 0 }, start + PASSAGE_MS / 2).scale).toBe(1);
  expect(passageAt({ start, heading: 1 }, start + PASSAGE_MS)).toMatchObject({ alpha: 0, done: true });
  expect(passageAt({ start, heading: 1 }, start - 5).alpha).toBe(1); // a frame's clock can stand just before the start
});

test("the new map opens short of home, holding the same point of the screen, and past it on the way out", () => {
  const home = { x: 100, y: 50, scale: 2 };
  const at = { x: 500, y: 400 };
  const world = (cam) => (at.x - cam.x) / cam.scale;
  const closer = arriveFrom(home, 1, at);
  expect(closer.scale).toBeLessThan(home.scale);
  expect(world(closer)).toBeCloseTo(world(home));
  expect(arriveFrom(home, -1, at).scale).toBeGreaterThan(home.scale);
  expect(arriveFrom(home, 0, at)).toEqual(home);
});
