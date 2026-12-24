import { test, expect } from "vitest";
import { templates } from "./model";
import { answer } from "./RushBot";
import { mermaid } from "./Share";
import { assess, briefs } from "./Academy";

test("each interview can be passed within its budget", () => {
  const amendments: Record<string, number>[] = [
    { db: 1200 },
    { server: 2200, db: 900, replica: 1800 },
    { cdn: 5000, storage: 1600 },
  ];
  briefs.forEach((b, i) => {
    const seed = templates[b.base];
    const c = {
      ...seed,
      rate: b.rate,
      nodes: seed.nodes.map((n) => ({
        ...n,
        capacity: amendments[i][n.kind] ?? n.capacity,
      })),
    };
    const score = assess(i, c);
    expect(score.points, JSON.stringify(score)).toBe(100);
    expect(assess(i, { ...c, rate: 1 }).points).toBeLessThan(100);
  });
});
test("RushBot trials preserve the input and target the bottleneck", () => {
  const c = templates["Flash sale"];
  const response = answer("Analyze my design", c);
  expect(response.next!.nodes.at(-1)!.capacity).toBe(1200);
  expect(c.nodes.at(-1)!.capacity).toBe(800);
  expect(answer("Analyze", templates["Blank canvas"]).text).toContain(
    "Add users",
  );
});
test("Mermaid export maps node IDs to a stable order", () => {
  expect(mermaid(templates["Flash sale"])).toContain("node0 --> node1");
});
