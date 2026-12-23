import { meta } from "./art";
import type { Config, Block, Frame } from "./engine";
export const num = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 1 });
export const block = (
  id: string,
  kind: Block["kind"],
  x: number,
  y: number,
  name = meta[kind].title,
  capacity = meta[kind].cap,
): Block => ({ id, kind, x, y, name, capacity });
export const initial: Config = {
  rate: 2400,
  duration: 30,
  reads: 70,
  hit: 80,
  pattern: "spike",
  nodes: [
    block("u", "users", 90, 260),
    block("l", "lb", 275, 260),
    block("a", "server", 470, 133, "API server 1", 1450),
    block("b", "server", 470, 387, "API server 2", 1450),
    block("c", "cache", 665, 260),
    block("d", "db", 850, 260),
  ],
  edges: [
    ["u", "l"],
    ["l", "a"],
    ["l", "b"],
    ["a", "c"],
    ["b", "c"],
    ["c", "d"],
  ],
};
export const templates: Record<string, Config> = {
  "Flash sale": initial,
  "Server outage": {
    ...initial,
    pattern: "steady",
    rate: 1800,
    nodes: initial.nodes.map((n) =>
      n.id === "a"
        ? { ...n, outage: { start: 10, end: 20 } }
        : n.id === "d"
          ? { ...n, capacity: 1600 }
          : n,
    ),
  },
  "Email burst": {
    ...initial,
    reads: 0,
    rate: 1600,
    nodes: [
      block("u", "users", 120, 260),
      block("a", "server", 350, 260, "Email API", 2000),
      { ...block("q", "queue", 590, 260, "Email queue", 1200), buffer: 300 },
      block("d", "db", 820, 260, "Delivery log", 2000),
    ],
    edges: [
      ["u", "a"],
      ["a", "q"],
      ["q", "d"],
    ],
  },
  "Uneven servers": {
    ...initial,
    pattern: "steady",
    rate: 1800,
    nodes: initial.nodes.map((n) => ({
      ...n,
      capacity:
        ({ a: 600, b: 1600, d: 2000 } as Record<string, number>)[n.id] ??
        n.capacity,
    })),
  },

  "URL shortener": {
    ...initial,
    pattern: "ramp",
    rate: 1600,
    nodes: [
      block("u", "users", 190, 260),
      block("a", "server", 470, 260),
      block("d", "db", 750, 260),
    ],
    edges: [
      ["u", "a"],
      ["a", "d"],
    ],
  },
  "News feed": {
    ...initial,
    rate: 1800,
    reads: 90,
    pattern: "steady",
    nodes: [
      block("u", "users", 120, 260),
      block("a", "server", 350, 260),
      block("c", "cache", 590, 260),
      block("d", "db", 820, 260),
    ],
    edges: [
      ["u", "a"],
      ["a", "c"],
      ["c", "d"],
    ],
  },
  "Blank canvas": { ...initial, nodes: [], edges: [] },
};
export const classes = [
  "users",
  "lb",
  "server",
  "cache",
  "queue",
  "db",
] as const;
export function summary(frames: Frame[]) {
  const end = frames.at(-1)!;
  return [
    end.sent / end.second,
    end.completed / end.second,
    end.p95,
    end.errors,
  ];
}
export function peak(frames: Frame[], id: string) {
  return Math.max(...frames.map((f) => f.util[id] || 0));
}
export function diagnosis(c: Config, f: Frame[]) {
  const bottleneck = c.nodes
    .filter((n) => n.kind !== "users")
    .sort(
      (a, b) =>
        (f.at(-1)!.rejected[b.id] || 0) - (f.at(-1)!.rejected[a.id] || 0) ||
        Math.max(...f.map((x) => x.queued[b.id] || 0)) -
          Math.max(...f.map((x) => x.queued[a.id] || 0)) ||
        peak(f, b.id) - peak(f, a.id),
    )[0];
  if (!bottleneck) return "";
  const p = peak(f, bottleneck.id);
  if (bottleneck.outage && f.at(-1)!.failed)
    return (
      bottleneck.name +
      " had a scheduled outage. Check lost requests and the remaining servers’ capacity."
    );
  const advice = {
    users: "",
    lb: "Increase routing capacity.",
    server: "Add a parallel server or increase capacity.",
    cache: "Raise cache capacity. Hit rate only reduces downstream demand.",
    queue:
      "Increase the processing rate for sustained traffic. A bigger buffer helps absorb a short burst.",
    db: "Increase database capacity. A read cache cannot absorb writes.",
  };
  return p < 95 && !f.at(-1)!.failed
    ? "Peak utilization was " +
        num(p) +
        "% on " +
        bottleneck.name +
        ". Try a higher request rate."
    : bottleneck.name +
        " peaked at " +
        num(p) +
        "%. " +
        advice[bottleneck.kind];
}
