import { expect, test } from "vitest";
import {
  recipes,
  keys,
  generate,
  suggest,
  benchmark,
  sizeForTarget,
  forecast,
  estimate,
} from "./planning";
import { validate, simulate } from "./engine";
import { templates } from "./model";
for (const key of keys) {
  test("generate " + recipes[key][0], () => {
    for (const layout of ["one", "pair", "elastic"]) {
      const c = generate(key, layout, 1500, "spike");
      expect(validate(c)).toBeNull();
      expect(simulate(c).at(-1)!.completed).toBeGreaterThan(0);
    }
  });
}
test("recognize application patterns", () => {
  expect(suggest("a video streaming site")).toBe("media");
  expect(suggest("a store for clothes")).toBe("shop");
  expect(suggest("email batches")).toBe("email");
});
test("compute a peak and include it in trials", () => {
  const target = forecast(10000, 12, 20, 1);
  expect(target).toBe(2400);
  const rows = benchmark(templates["Flash sale"], target, 100);
  expect(rows.map((r) => r.rate)).toContain(2400);
  expect(rows.some((r) => !r.pass)).toBe(true);
});
test("bill the mean number of simulated instances", () => {
  const c = templates["Auto scaling"],
    frames = simulate(c);
  const bill = estimate(c, frames, 100, { step2: 2 });
  const pool = bill.rows.find((r) => r.n.id === "step2")!;
  expect(pool.copies).toBeGreaterThan(1);
  expect(pool.total).toBeCloseTo(200 * pool.copies);
});
test("capacity trial removes flash sale losses and preserves the source", () => {
  const c = templates["Flash sale"];
  const plan = sizeForTarget(c, 2400, 100);
  expect(plan.pass).toBe(true);
  expect(plan.end.failed).toBe(0);
  expect(plan.trial.nodes.at(-1)!.capacity).toBe(1200);
  expect(c.nodes.at(-1)!.capacity).toBe(800);
  expect(sizeForTarget(templates["Network lag"], 600, 1000).pass).toBe(false);
});
