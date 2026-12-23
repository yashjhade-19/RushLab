/** Deterministic, local-only simulator. All internal timestamps are in seconds. */
export type Block = {
  id: string;
  kind: "users" | "lb" | "server" | "cache" | "queue" | "db";
  buffer?: number;
  outage?: { start: number; end: number };
  policy?: "round" | "least" | "weighted";
  name: string;
  capacity: number;
  x: number;
  y: number;
};
export type Config = {
  rate: number;
  pattern: "steady" | "ramp" | "spike";
  duration: number;
  reads: number;
  hit: number;
  nodes: Block[];
  edges: [string, string][];
};
export type Frame = {
  second: number;
  incoming: number;
  throughput: number;
  p95: number;
  errors: number;
  util: Record<string, number>;
  queued: Record<string, number>;
  down: string[];
  rejected: Record<string, number>;
  sent: number;
  completed: number;
  failed: number;
};

const nextKinds: Record<Block["kind"], Block["kind"][]> = {
  users: ["lb", "server"],
  lb: ["server"],
  server: ["cache", "queue", "db"],
  queue: ["db"],
  cache: ["db"],
  db: [],
};
const between = (v: number, low: number, high: number) =>
  Number.isFinite(v) && v >= low && v <= high;

export function validate(c: Config): string | null {
  if (!Number.isInteger(c.rate) || !between(c.rate, 1, 5000))
    return "Choose a peak rate from 1 to 5,000 requests per second.";
  if (!Number.isInteger(c.duration) || !between(c.duration, 1, 60))
    return "Choose a duration of 1 to 60 seconds.";
  if (!between(c.reads, 0, 100) || !between(c.hit, 0, 100))
    return "Use percentages from 0 to 100 for reads and cache hits.";
  if (!["steady", "ramp", "spike"].includes(c.pattern))
    return "Choose a traffic pattern.";
  if (
    !Array.isArray(c.nodes) ||
    c.nodes.length > 64 ||
    !Array.isArray(c.edges) ||
    c.edges.length > 256
  )
    return "Use at most 64 components and 256 connections.";
  if (
    c.nodes.some(
      (n) => !n || typeof n.id !== "string" || !n.id || n.id.length > 128,
    )
  )
    return "Every component needs a valid ID.";
  if (c.edges.some((e) => !Array.isArray(e) || e.length !== 2))
    return "Each connection must have a source and destination.";
  const byId = new Map(c.nodes.map((n) => [n.id, n]));
  if (byId.size !== c.nodes.length) return "Each component needs a unique ID.";
  for (const n of c.nodes) {
    if (!Object.hasOwn(nextKinds, n.kind)) return "Unknown component type.";
    if (n.kind !== "users" && !between(n.capacity, 1, 100000))
      return `Set the capacity of ${n.name} between 1 and 100,000 requests per second.`;
    if (
      n.buffer !== undefined &&
      (n.kind !== "queue" ||
        !Number.isInteger(n.buffer) ||
        !between(n.buffer, 0, 100000))
    )
      return "Set a message queue buffer from 0 to 100,000 whole jobs.";
    if (
      n.policy !== undefined &&
      (n.kind !== "lb" || !["round", "least", "weighted"].includes(n.policy))
    )
      return "Choose a supported routing policy on a load balancer.";
    if (n.outage !== undefined) {
      const o = n.outage;
      if (
        n.kind !== "server" ||
        !o ||
        !Number.isInteger(o.start) ||
        !Number.isInteger(o.end) ||
        o.start < 0 ||
        o.end > c.duration ||
        o.end <= o.start
      )
        return `Set a server outage with whole seconds between 0 and ${c.duration}. The end must be after the start.`;
    }
  }
  if (!c.nodes.some((n) => n.kind === "users"))
    return "Add users to send traffic.";
  const inputs = new Set<string>();
  const outputs = new Map<string, Set<string>>();
  for (const [a, b] of c.edges) {
    const from = byId.get(a),
      to = byId.get(b);
    if (!from || !to) return "Remove the connection to the missing component.";
    if (!nextKinds[from.kind].includes(to.kind))
      return `Invalid route from ${from.name} to ${to.name}. Check the component order.`;
    const links = outputs.get(a) ?? new Set<string>();
    if (links.has(b))
      return `Remove the duplicate link from ${from.name} to ${to.name}.`;
    outputs.set(a, links.add(b));
    inputs.add(b);
  }
  // Edges only advance through the tiers, so these conditions imply reachability.
  for (const n of c.nodes) {
    if (n.kind !== "users" && !inputs.has(n.id))
      return `Connect a traffic source to ${n.name}.`;
    if (n.kind !== "db" && !outputs.has(n.id))
      return `Connect the output of ${n.name}.`;
  }
  return null;
}

function arrivals(c: Config, i: number) {
  const phase = (i + 0.5) / c.duration;
  if (c.pattern === "spike") {
    const edge = Math.min(phase, 1 - phase);
    const envelope =
      0.25 + 0.75 * Math.max(0, Math.min(1, (edge - 0.2) / 0.15));
    // A separate seed makes the traffic trace independent of cache outcomes.
    const noise = (Math.imul(i + 1, 2654435761) >>> 0) / 2 ** 32;
    const scale =
      i === Math.floor(c.duration / 2) ? 1 : envelope * (0.85 + 0.15 * noise);
    return Math.max(1, Math.round(c.rate * scale));
  }
  if (c.pattern === "ramp" && c.duration > 1)
    return Math.max(
      1,
      Math.round(c.rate * (0.1 + (0.9 * i) / (c.duration - 1))),
    );
  return c.rate;
}

type Request = { start: number; end: number; cacheableHit: boolean };
const targetMs = { users: 0, lb: 2, server: 20, cache: 2, queue: 10, db: 12 };

class Station {
  readonly workers: number;
  readonly service: number;
  readonly queueLimit: number;
  readonly links: Station[] = [];
  private pending: Request[] = [];
  private head = 0;
  private weights: number[] = [];
  rejected = 0;
  down = false;

  get count() {
    return this.pending.length - this.head;
  }
  get first() {
    return this.pending[this.head];
  }

  finish() {
    const req = this.pending[this.head++];
    // Amortized constant-time FIFO removal even for a large message buffer.
    if (this.head >= 512 && this.head * 2 >= this.pending.length) {
      this.pending = this.pending.slice(this.head);
      this.head = 0;
    }
    return req;
  }

  setHealth(t: number) {
    const outage = this.node.outage;
    this.down = !!outage && outage.start <= t && t < outage.end;
    if (this.down && this.count) {
      this.rejected += this.count;
      this.pending = [];
      this.head = 0;
    }
  }

  cursor = 0;
  busy = 0;
  last = 0;
  constructor(readonly node: Block) {
    const capacity = node.kind === "users" ? 1 : node.capacity;
    this.workers = Math.max(
      1,
      Math.round((capacity * targetMs[node.kind]) / 1000),
    );
    this.service = this.workers / capacity;
    this.queueLimit =
      node.kind === "queue" ? (node.buffer ?? 3000) : Math.ceil(capacity / 4);
  }

  route(): Station | undefined {
    const links = this.links;
    if (this.node.kind !== "lb") return links[this.cursor++ % links.length];
    // Only explicit load balancers perform health checks.
    if (this.node.policy === "weighted") {
      let total = 0,
        best = -1;
      for (let i = 0; i < links.length; i++) {
        const target = links[i];
        if (target.down) continue;
        total += target.node.capacity;
        this.weights[i] = (this.weights[i] ?? 0) + target.node.capacity;
        if (best < 0 || this.weights[i] > this.weights[best]) best = i;
      }
      if (best < 0) return;
      this.weights[best] -= total;
      return links[best];
    }
    let best = -1;
    for (let offset = 0; offset < links.length; offset++) {
      const i = (this.cursor + offset) % links.length;
      if (links[i].down) continue;
      if (best < 0 || links[i].count < links[best].count) best = i;
      if (this.node.policy !== "least") break;
    }
    if (best < 0) return;
    this.cursor = (best + 1) % links.length;
    return links[best];
  }

  forward(req: Request, now: number) {
    const next = this.route();
    if (!next) this.rejected++;
    else next.accept(req, now);
  }

  account(now: number) {
    this.busy += (now - this.last) * Math.min(this.workers, this.count);
    this.last = now;
  }

  accept(req: Request, now: number) {
    if (this.down || this.count >= this.workers + this.queueLimit) {
      this.rejected++;
      return;
    }
    this.account(now);
    // Equal service times keep completion events in arrival order. Once all
    // slots are busy, this job starts when its predecessor on that slot ends.
    const predecessor =
      this.count >= this.workers
        ? this.pending[this.pending.length - this.workers]
        : undefined;
    req.end = (predecessor?.end ?? now) + this.service;
    this.pending.push(req);
  }
}

const epsilon = 1e-10;
const downstreamFirst = {
  users: 4,
  lb: 3,
  server: 2,
  cache: 1,
  queue: 1,
  db: 0,
};
const round = (n: number) => Math.round(n * 100) / 100;

export function simulate(c: Config): Frame[] {
  const problem = validate(c);
  if (problem) throw new Error(problem);
  const stations = c.nodes.map((n) => new Station(n));
  const lookup = new Map(stations.map((s) => [s.node.id, s]));
  for (const [a, b] of c.edges) lookup.get(a)!.links.push(lookup.get(b)!);
  const sources = stations.filter((s) => s.node.kind === "users");
  // Release capacity downstream before forwarding a simultaneous completion.
  stations.sort(
    (a, b) => downstreamFirst[a.node.kind] - downstreamFirst[b.node.kind],
  );

  let seed = 2026;
  function sample(percent: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32 < percent / 100;
  }
  const frames: Frame[] = [];
  let sent = 0,
    completed = 0;
  // 0.1ms resolution. No completion can take longer than the observation window.
  const histogram = new Uint32Array(1 + c.duration * 10000);

  function advance(until: number) {
    while (true) {
      let station: Station | undefined;
      let next = Infinity;
      for (const s of stations) {
        const first = s.first;
        if (first && first.end < next - epsilon) {
          station = s;
          next = first.end;
        }
      }
      if (!station || next > until + epsilon) return;
      station.account(next);
      const req = station.finish();
      const kind = station.node.kind;
      if (kind === "db" || (kind === "cache" && req.cacheableHit)) {
        completed++;
        histogram[Math.round((next - req.start) * 10000)]++;
      } else station.forward(req, next);
    }
  }

  for (let i = 0; i < c.duration; i++) {
    // Completions at t=i were processed at the end of the previous frame.
    for (const station of stations) station.setHealth(i);
    const incoming = arrivals(c, i);
    const previous = completed;
    for (let j = 0; j < incoming; j++) {
      const start = i + j / incoming;
      advance(start);
      const source = sources[sent++ % sources.length];
      // Draw both samples for every arrival, independent of routing and failures.
      const read = sample(c.reads);
      const cacheableHit = sample(c.hit) && read;
      source.forward({ start, end: start, cacheableHit }, start);
    }
    advance(i + 1);
    const down: string[] = [];
    const rejected: Frame["rejected"] = Object.create(null);
    let failed = 0;
    const util: Frame["util"] = Object.create(null);
    const queued: Frame["queued"] = Object.create(null);
    for (const s of stations) {
      s.account(i + 1);
      if (s.down) down.push(s.node.id);
      rejected[s.node.id] = s.rejected;
      failed += s.rejected;
      util[s.node.id] = round((100 * s.busy) / s.workers);
      queued[s.node.id] = Math.max(0, s.count - s.workers);
      s.busy = 0;
    }
    let rank = Math.ceil(0.95 * completed);
    let bucket = 0;
    while (rank > histogram[bucket]) rank -= histogram[bucket++];
    frames.push({
      second: i + 1,
      incoming,
      throughput: completed - previous,
      sent,
      completed,
      failed,
      errors: sent ? round((100 * failed) / sent) : 0,
      p95: bucket / 10,
      util,
      queued,
      rejected,
      down,
    });
  }
  return frames;
}
