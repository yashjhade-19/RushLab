import { test, expect } from "vitest";
import { templates, classes } from "./model";
import { simulate, validate } from "./engine";
for (const [key, c] of Object.entries(templates)) {
  if (!c.nodes.length) continue;
  test("valid scenario: " + key, () => {
    expect(validate(c)).toBeNull();
    const frames = simulate(c);
    for (const frame of frames) {
      expect(frame.completed + frame.failed).toBeLessThanOrEqual(frame.sent);
      expect(Object.values(frame.rejected).reduce((a, b) => a + b, 0)).toBe(
        frame.failed,
      );
    }
  });
}
test("all components have examples", () =>
  expect(
    new Set(
      Object.values(templates).flatMap((c) => c.nodes.map((n) => n.kind)),
    ),
  ).toEqual(new Set(classes)));
test("scaling changes pool size", () =>
  expect(
    Math.max(
      ...simulate(templates["Auto scaling"]).map((f) => f.instances.step2),
    ),
  ).toBeGreaterThan(1));
test("network disruption affects packets and latency", () => {
  const results = simulate(templates["Network lag"]);
  expect(results[0].lost).toBe(0);
  expect(results.at(-1)!.lost).toBeGreaterThan(0);
  expect(results.at(-1)!.p95).toBeGreaterThan(350);
});
test("circuit trips during failure", () =>
  expect(
    simulate(templates["Circuit breaker"]).some((f) => f.open.length),
  ).toBeTruthy());
test("replica only takes reads", () => {
  const f = simulate({ ...templates["Read replicas"], reads: 0 }).at(-1)!;
  expect(f.util.r).toBe(0);
  expect(f.util.p).toBeGreaterThan(0);
});
