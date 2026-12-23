import { describe, expect, it } from "vitest";
import { simulate, validate, type Block, type Config } from "./engine";

function node(kind: Block["kind"], capacity: number, id: string = kind): Block {
  return { kind, capacity, id, name: id, x: 0, y: 0 };
}
function graph(params: Partial<Config> = {}): Config {
  const base = {
    rate: 200,
    duration: 5,
    reads: 100,
    hit: 75,
    pattern: "steady" as const,
    nodes: [node("users", 0), node("server", 500), node("db", 1000)],
  };
  const nodes = params.nodes ?? base.nodes;
  const edges = nodes
    .slice(1)
    .map((n, i) => [nodes[i].id, n.id] as [string, string]);
  return { ...base, edges, ...params };
}

describe("Validation", () => {
  it("requires a path through an app to a database", () => {
    expect(validate(graph())).toBeNull();
    expect(validate(graph({ edges: [] }))).toBeTruthy();
    expect(validate(graph({ edges: [["users", "db"]] }))).toBeTruthy();
    expect(
      validate(
        graph({
          edges: [
            ["users", "server"],
            ["server", "db"],
            ["db", "server"],
          ],
        }),
      ),
    ).toBeTruthy();
    expect(
      validate(graph({ nodes: [node("users", 0), node("server", 1)] })),
    ).toBeTruthy();
  });
  it("rejects duplicate links and invalid ranges", () => {
    expect(
      validate(
        graph({
          edges: [
            ["users", "server"],
            ["users", "server"],
            ["server", "db"],
          ],
        }),
      ),
    ).toBeTruthy();
    expect(() => simulate(graph({ duration: 0 }))).toThrow();
    expect(() => simulate(graph({ rate: NaN }))).toThrow();
    expect(() => simulate(graph({ hit: 101 }))).toThrow();
  });
});

describe("Event processing", () => {
  it("computes latency and utilization exactly under light load", () => {
    const frames = simulate(graph());
    expect(frames).toHaveLength(5);
    const end = frames[4];
    expect(end.util.server).toBe(40);
    expect(end.util.db).toBe(20);
    expect(end.p95).toBe(32);
    expect(end.errors).toBe(0);
    expect(end.throughput).toBe(200);
    expect(end.sent - end.completed).toBe(6);
  });
  it("can sustain exact capacity and release workers at arrival time", () => {
    const end = simulate(graph({ rate: 500 })).at(-1)!;
    expect(end.queued.server).toBe(0);
    expect(end.util.server).toBe(100);
    expect(end.failed).toBe(0);
    expect(end.throughput).toBe(500);
  });
  it("queues then sheds excess load, counting each request once", () => {
    const end = simulate(graph({ rate: 1200 })).at(-1)!;
    expect(end.util.server).toBe(100);
    expect(end.throughput).toBe(500);
    expect(end.failed).toBeGreaterThan(3000);
    expect(end.queued.server).toBeLessThanOrEqual(125);
    expect(end.sent - end.failed - end.completed).toBeLessThanOrEqual(
      125 + 10 + 12,
    );
    expect(end.p95).toBeGreaterThan(275);
  });
  it("uses deterministic round robin for parallel servers", () => {
    const end = simulate(
      graph({
        rate: 800,
        nodes: [
          node("users", 0),
          node("lb", 2000),
          node("server", 500, "a"),
          node("server", 500, "b"),
          node("db", 1000),
        ],
        edges: [
          ["users", "lb"],
          ["lb", "a"],
          ["lb", "b"],
          ["a", "db"],
          ["b", "db"],
        ],
      }),
    ).at(-1)!;
    expect(end.util.a).toBe(80);
    expect(end.util.b).toBe(80);
    expect(end.util.db).toBe(80);
    expect(end.throughput).toBe(800);
  });
  it("serves cache hits only on reads, passing every write to storage", () => {
    const params = {
      rate: 800,
      hit: 100,
      nodes: [
        node("users", 0),
        node("server", 1000),
        node("cache", 1000),
        node("db", 500),
      ],
    };
    const reads = simulate(graph(params)).at(-1)!;
    const writes = simulate(graph({ ...params, reads: 0 })).at(-1)!;
    expect(reads.throughput).toBe(800);
    expect(reads.util.db).toBe(0);
    expect(reads.p95).toBe(22);
    // A 1s frame is not a multiple of the six workers’ 12ms cycle.
    expect(Math.abs(writes.throughput - 500)).toBeLessThan(6);
    expect(writes.util.db).toBe(100);
  });
  it("produces a repeatable spike with buildup, cooldown and recovery", () => {
    const config = graph({ rate: 900, duration: 30, pattern: "spike" });
    const frames = simulate(config);
    expect(frames).toEqual(simulate(config));
    expect(frames[0].incoming).toBeLessThanOrEqual(225);
    expect(frames[15].incoming).toBe(900);
    expect(frames[15].queued.server).toBeGreaterThan(0);
    expect(frames[29].queued.server).toBe(0);
    for (const f of frames) {
      expect(f.sent).toBeGreaterThanOrEqual(f.completed + f.failed);
      expect(f.util.server).toBeLessThanOrEqual(100);
      expect(f.util.db).toBeLessThanOrEqual(100);
    }
  });
  it("ramps smoothly and includes the peak", () => {
    expect(
      simulate(graph({ pattern: "ramp", duration: 3 })).map((f) => f.incoming),
    ).toEqual([20, 110, 200]);
  });
});

it("reproduces the mixed-workload comparison in ENGINE.md", () => {
  function run(dbCapacity: number) {
    return simulate(
      graph({
        rate: 2400,
        duration: 30,
        reads: 70,
        hit: 80,
        pattern: "spike",
        nodes: [
          node("users", 0),
          node("lb", 5000),
          node("server", 1450, "a"),
          node("server", 1450, "b"),
          node("cache", 4000),
          node("db", dbCapacity),
        ],
        edges: [
          ["users", "lb"],
          ["lb", "a"],
          ["lb", "b"],
          ["a", "cache"],
          ["b", "cache"],
          ["cache", "db"],
        ],
      }),
    ).at(-1)!;
  }
  expect(run(800)).toMatchObject({
    sent: 39315,
    completed: 37651,
    failed: 1650,
    p95: 285.8,
    errors: 4.2,
  });
  expect(run(1200)).toMatchObject({
    sent: 39315,
    completed: 39301,
    failed: 0,
    p95: 36.1,
    errors: 0,
  });
});

describe("Message queues", () => {
  function jobs(buffer?: number) {
    return graph({
      rate: 400,
      duration: 10,
      pattern: "spike",
      nodes: [
        node("users", 0),
        node("server", 500),
        { ...node("queue", 270), buffer },
        node("db", 1000),
      ],
    });
  }
  it("stores a transient burst, then catches up at the consumer rate", () => {
    const frames = simulate(jobs());
    const end = frames.at(-1)!;
    expect(Math.max(...frames.map((f) => f.queued.queue))).toBeGreaterThan(300);
    expect(end.queued.queue).toBe(0);
    expect(end.failed).toBe(0);
    expect(end.p95).toBeGreaterThan(1000);
    expect(end.completed).toBeGreaterThan(end.sent - 10);
  });
  it("rejects when the configured waiting room fills", () => {
    const small = simulate(jobs(50));
    const zero = simulate(jobs(0));
    expect(Math.max(...small.map((f) => f.queued.queue))).toBeLessThanOrEqual(
      50,
    );
    expect(small.at(-1)!.failed).toBeGreaterThan(0);
    expect(small.at(-1)!.rejected.queue).toBe(small.at(-1)!.failed);
    expect(zero.at(-1)!.failed).toBeGreaterThan(small.at(-1)!.failed);
    expect(zero.every((f) => f.queued.queue === 0)).toBe(true);
  });
  it("rejects impossible buffers and invalid routes", () => {
    for (const size of [-1, 5.5, 100001, NaN])
      expect(validate(jobs(size))).toBeTruthy();
    expect(
      validate(
        graph({
          nodes: [node("users", 0), node("queue", 100), node("db", 500)],
        }),
      ),
    ).toBeTruthy();
  });
});

describe("Routing policies and outages", () => {
  function pair(
    policy: Block["policy"],
    a: Partial<Block> = {},
    b: Partial<Block> = {},
  ) {
    return graph({
      rate: 800,
      nodes: [
        node("users", 0),
        { ...node("lb", 2000), policy },
        { ...node("server", 250, "a"), ...a },
        { ...node("server", 750, "b"), ...b },
        node("db", 1000),
      ],
      edges: [
        ["users", "lb"],
        ["lb", "a"],
        ["lb", "b"],
        ["a", "db"],
        ["b", "db"],
      ],
    });
  }
  it("splits traffic by capacity with smooth weighted round robin", () => {
    const rr = simulate(pair("round")).at(-1)!;
    const weighted = simulate(pair("weighted")).at(-1)!;
    expect(rr.rejected.a).toBeGreaterThan(0);
    expect(weighted.util.a).toBe(80);
    expect(weighted.util.b).toBe(80);
    expect(weighted.failed).toBe(0);
    expect(weighted.throughput).toBe(800);
  });
  it("avoids growing an overloaded queue with least outstanding routing", () => {
    const least = simulate(pair("least")).at(-1)!;
    expect(least.failed).toBe(0);
    expect(least.throughput).toBe(800);
    expect(least.util.a).toBe(100);
    expect(least.queued.a).toBeLessThan(20);
  });
  it("drops all outstanding work and rejects direct traffic for just the specified interval", () => {
    const frames = simulate(
      graph({
        nodes: [
          node("users", 0),
          { ...node("server", 500), outage: { start: 1, end: 3 } },
          node("db", 1000),
        ],
      }),
    );
    expect(frames.map((f) => f.down)).toEqual([
      [],
      ["server"],
      ["server"],
      [],
      [],
    ]);
    expect(frames.map((f) => f.rejected.server)).toEqual([
      0, 203, 403, 403, 403,
    ]);
    expect(frames[2].util.server).toBe(0);
    expect(frames[2].completed + frames[2].failed).toBe(frames[2].sent);
    expect(frames.at(-1)!.throughput).toBe(200);
  });
  it.each(["round", "least", "weighted"] as const)(
    "detects outages and restores capacity with %s",
    (policy) => {
      const frames = simulate(
        pair(
          policy,
          { capacity: 1000, outage: { start: 1, end: 3 } },
          { capacity: 1000 },
        ),
      );
      expect(frames[1].util.a).toBe(0);
      expect(frames[2].util.b).toBe(80);
      expect(frames[1].rejected.a).toBeGreaterThan(0);
      expect(frames.at(-1)!.failed).toBe(frames[1].rejected.a);
      expect(frames.at(-1)!.util.a).toBe(40);
    },
  );
  it("attributes no-route failures to the load balancer and conserves counts", () => {
    const outage = { start: 0, end: 2 };
    const frames = simulate(pair("weighted", { outage }, { outage }));
    expect(frames[0].rejected.lb).toBeGreaterThan(790);
    for (const f of frames) {
      expect(f.failed).toBe(
        Object.values(f.rejected).reduce((a, b) => a + b, 0),
      );
      expect(f.completed + f.failed).toBeLessThanOrEqual(f.sent);
    }
    expect(frames.at(-1)!.throughput).toBe(800);
  });
  it("rejects invalid outage intervals and routing policies", () => {
    for (const [start, end] of [
      [-1, 1],
      [2, 2],
      [1, 7],
      [1, 2.5],
    ])
      expect(validate(pair("round", { outage: { start, end } }))).toBeTruthy();
    expect(validate(pair("unknown" as Block["policy"]))).toBeTruthy();
    expect(validate(pair("least", { capacity: 100001 }))).toBeTruthy();
  });
});
