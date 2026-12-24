import { simulate, type Config, type Block, type Frame } from "./engine";
import { block } from "./model";

export const recipes = {
  shop: [
    "Online store",
    75,
    80,
    "Cache product views. Orders still reach storage.",
  ],
  feed: [
    "News feed",
    90,
    70,
    "Send missed reads to a replica. Writes go to the primary.",
  ],
  media: [
    "Media library",
    95,
    85,
    "Serve popular files from a CDN and fetch misses from object storage.",
  ],
  chat: [
    "Live chat",
    30,
    0,
    "Use socket services for messages and store the conversation.",
  ],
  email: [
    "Background jobs",
    0,
    0,
    "Buffer jobs in an event stream before worker processing.",
  ],
  api: [
    "Web API",
    60,
    0,
    "Use an API gateway in front of application servers and storage.",
  ],
} as const;
export type Recipe = keyof typeof recipes;
export const keys = Object.keys(recipes) as Recipe[];
export function suggest(text: string): Recipe {
  const patterns: [Recipe, RegExp][] = [
    ["chat", /chat|websocket|messag|real[- ]?time/i],
    ["email", /mail|notif|batch|queue|worker/i],
    ["media", /photo|video|image|media|file|streaming|upload|cdn/i],
    ["feed", /feed|news|article|blog|social|post|forum/i],
    [
      "shop",
      /shop|order|cart|market|sale|product|checkout|store|commerce|ticket|book|food|delivery/i,
    ],
  ];
  return patterns.find(([, pattern]) => pattern.test(text))?.[0] ?? "api";
}
export function generate(
  kind: Recipe,
  layout: string,
  rate: number,
  pattern: Config["pattern"],
): Config {
  const [, reads, hit] = recipes[kind];
  const nodes: Block[] = [],
    edges: Config["edges"] = [];
  const pair = layout === "pair";
  const cap = (share = 1) =>
    Math.ceil(Math.max(rate * share * 1.25, 100) / 50) * 50;
  let prev: Block[] = [],
    layer = 0,
    id = 0;
  const make = (
    kind: Block["kind"],
    name: string,
    capacity = cap(),
    props: Partial<Block> = {},
  ) => ({ ...block("n" + ++id, kind, 0, 0, name, capacity), ...props });
  function append(...column: Block[]) {
    column.forEach((n, k) => {
      n.x = layer;
      n.y = column.length === 1 ? 260 : k ? 374 : 146;
      for (const p of prev) edges.push([p.id, n.id]);
      nodes.push(n);
    });
    prev = column;
    layer++;
  }
  append(make("users", "Users", 0));
  if (kind === "media") append(make("cdn", "CDN"));
  if (kind === "api") append(make("gateway", "API gateway"));
  if (pair) append(make("lb", "Balancer"));
  const service = kind === "chat" ? "socket" : "server";
  const title = kind === "chat" ? "Socket" : "API";
  if (pair)
    append(
      make(service, title + " 1", cap(0.5)),
      make(service, title + " 2", cap(0.5)),
    );
  else if (layout === "elastic" && kind !== "chat")
    append(
      make("server", "API pool", cap(0.4), {
        scale: { min: 1, max: 4, up: 75, down: 30, delay: 2 },
      }),
    );
  else append(make(service, title));
  if (kind === "shop" || kind === "feed") append(make("cache", "Cache"));
  if (kind === "email") {
    append(make("broker", "Broker", cap(), { buffer: rate * 2 }));
    append(
      make(
        "worker",
        "Worker",
        pattern === "spike" ? Math.ceil(rate * 0.8) : cap(),
      ),
    );
  }
  if (kind === "media") append(make("storage", "Object store", cap(0.4)));
  else if (kind === "feed")
    append(
      make("db", "Primary", cap(0.3)),
      make("replica", "Read replica", cap(0.45)),
    );
  else
    append(
      make(
        "db",
        kind === "email" ? "Job log" : "Database",
        kind === "shop" ? cap(0.55) : cap(),
      ),
    );
  for (const n of nodes) n.x = 80 + (780 * n.x) / (layer - 1);
  return { nodes, edges, rate, reads, hit, pattern, duration: 30 };
}
export const forecast = (
  users: number,
  rpm: number,
  growth: number,
  burst: number,
) => Math.ceil(((users * rpm) / 60) * (1 + growth / 100) * burst);
export function benchmark(c: Config, target: number, p95: number) {
  const rates = Array.from(
    new Set(
      [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((k) =>
        Math.max(1, Math.min(5000, Math.round(target * k))),
      ),
    ),
  );
  return rates.map((rate) => {
    const f = simulate({ ...c, rate }).at(-1)!;
    const pass = f.failed === 0 && f.p95 <= p95 && f.completed >= 0.99 * f.sent;
    return {
      rate,
      pass,
      failed: f.failed,
      p95: f.p95,
      throughput: Math.round(f.completed / f.second),
    };
  });
}
export const prices: Record<Block["kind"], number> = {
  users: 0,
  lb: 0.025,
  server: 0.08,
  cache: 0.06,
  db: 0.15,
  queue: 0.03,
  gateway: 0.025,
  limiter: 0.015,
  cdn: 0.025,
  proxy: 0.03,
  broker: 0.1,
  worker: 0.055,
  replica: 0.12,
  shard: 0.15,
  storage: 0.04,
  socket: 0.07,
  breaker: 0.01,
};
export function estimate(
  c: Config,
  frames: Frame[],
  hours: number,
  rates: Record<string, number>,
) {
  const rows = c.nodes
    .filter((n) => n.kind !== "users")
    .map((n) => {
      const price = rates[n.id] ?? prices[n.kind];
      const copies = frames.length
        ? frames.reduce((s, f) => s + f.instances[n.id], 0) / frames.length
        : 1;
      return { n, price, copies, total: price * copies * hours };
    });
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}

// A bounded what-if experiment. Each candidate undergoes a fresh simulation.
export function sizeForTarget(c: Config, rate: number, p95: number) {
  let trial = { ...c, rate };
  let frames = simulate(trial);
  const meets = (f: Frame) =>
    f.failed === 0 && f.completed >= f.sent * 0.99 && f.p95 <= p95;
  for (let i = 0; i < 5; i++) {
    const end = frames.at(-1)!;
    if (meets(end) || end.lost) break;
    const hot = trial.nodes
      .filter(
        (n) => !n.outage && !["users", "limiter", "breaker"].includes(n.kind),
      )
      .filter(
        (n) =>
          n.capacity < 100000 &&
          frames.some((f) => f.util[n.id] >= 92 || f.queued[n.id] > 0),
      )
      .sort(
        (a, b) =>
          end.rejected[b.id] - end.rejected[a.id] ||
          Math.max(...frames.map((f) => f.queued[b.id])) -
            Math.max(...frames.map((f) => f.queued[a.id])),
      )[0];
    if (!hot) break;
    trial = {
      ...trial,
      nodes: trial.nodes.map((n) =>
        n === hot
          ? { ...n, capacity: Math.min(100000, Math.ceil(n.capacity * 1.5)) }
          : n,
      ),
    };
    frames = simulate(trial);
  }
  const end = frames.at(-1)!;
  const changes = trial.nodes.flatMap((n, i) => {
    const current = c.nodes[i].capacity;
    return n.capacity === current
      ? []
      : [{ name: n.name, id: n.id, before: current, after: n.capacity }];
  });
  return { trial, end, changes, pass: meets(end) };
}
