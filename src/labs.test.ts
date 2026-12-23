import { it, expect } from "vitest";
import { simulate } from "./engine";
import { tasks, grade } from "./labs";
import { templates } from "./model";
import { readDesign } from "./Projects";
for (const t of tasks) {
  it(t.name + " has a reproducible solution", () => {
    const base = templates[t.name];
    const c = {
      ...base,
      nodes: base.nodes.map((n) =>
        n.id === t.control
          ? {
              ...n,
              [t.field]: (
                {
                  "Flash sale": 1200,
                  "Uneven servers": "weighted",
                  "Server outage": 1900,
                  "Email burst": 3900,
                } as Record<string, string | number>
              )[t.name],
            }
          : n,
      ),
    };
    const before = simulate(base).at(-1)!,
      after = simulate(c).at(-1)!;
    console.log(
      t.name,
      [before, after].map((f) => [f.failed, f.p95, f.completed, f.sent]),
    );
    expect(grade(t, base, before).passed).toBe(false);
    expect(grade(t, c, after).passed).toBe(true);
    expect(grade(t, { ...c, rate: 100 }, after).passed).toBe(false);
    expect(readDesign(JSON.stringify({ c, frames: [] }))).toEqual(c);
  });
}
it("checks imported designs before rendering", () => {
  expect(() => readDesign('{"nodes":[null]}')).toThrow();
  expect(() =>
    readDesign(
      JSON.stringify({ ...templates["Flash sale"], edges: [["u", "z"]] }),
    ),
  ).toThrow();
});
