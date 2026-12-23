import type { Config, Frame, Block } from "./engine";
import { templates, num } from "./model";

export type Task = {
  name: string;
  story: string;
  hint: string;
  control: string;
  field: keyof Block;
  limit: number;
  losses: number;
  p95: number;
};
export const tasks: Task[] = [
  {
    name: "Flash sale",
    story:
      "Customers abandon checkout when the database stalls. Change only database capacity. Spend at most 1,300 operations per second.",
    hint: "At peak, the cache absorbs about 56% of requests. Leave headroom for random misses.",
    control: "d",
    field: "capacity",
    limit: 1300,
    losses: 0,
    p95: 60,
  },
  {
    name: "Uneven servers",
    story:
      "One server processes 600 requests per second, the other 1,600. Change only the load balancer policy to keep both healthy.",
    hint: "Equal shares send 900 requests per second to the small server. Try sharing in proportion to capacity.",
    control: "l",
    field: "policy",
    limit: 0,
    losses: 0,
    p95: 55,
  },
  {
    name: "Server outage",
    story:
      "Server 1 goes offline for ten seconds. Change only server 2 capacity. Stay within 2,000 requests per second.",
    hint: "The surviving server needs to carry the whole workload. Jobs already running on the failed machine are lost.",
    control: "b",
    field: "capacity",
    limit: 2000,
    losses: 25,
    p95: 55,
  },
  {
    name: "Email burst",
    story:
      "Keep every email during a short burst. Change only the queue buffer, allowing up to 4,000 waiting jobs.",
    hint: "The queue can absorb the temporary excess. Watch the time to finish the work after the spike.",
    control: "q",
    field: "buffer",
    limit: 4000,
    losses: 0,
    p95: 3000,
  },
];
export function grade(t: Task, c: Config, frame?: Frame) {
  const fixed = (cfg: Config) =>
    JSON.stringify({
      ...cfg,
      nodes: cfg.nodes.map((n) => ({
        ...n,
        x: 0,
        y: 0,
        name: "",
        ...(n.id === t.control ? { [t.field]: undefined } : {}),
      })),
    });
  const control = c.nodes.find((n) => n.id === t.control);
  const value = Number(control?.[t.field]);
  const checks: [boolean, string][] = [
    [
      fixed(c) === fixed(templates[t.name]),
      "Keep the original traffic and all other settings",
    ],
    ...(t.limit
      ? [
          [
            value <= t.limit,
            "Stay within " +
              num(t.limit) +
              " " +
              (t.field === "capacity" ? "operations/s" : "waiting jobs"),
          ] as [boolean, string],
        ]
      : []),
    [
      !!frame && frame.failed <= t.losses,
      "Lose at most " + t.losses + " requests",
    ],
    [
      !!frame && frame.completed > frame.sent * 0.99,
      "Complete over 99% of requests",
    ],
    [
      !!frame && frame.p95 <= t.p95,
      "Keep P95 latency at or below " + num(t.p95) + " ms",
    ],
  ];
  return {
    checks,
    score: Math.round(
      (checks.filter(([ok]) => ok).length * 100) / checks.length,
    ),
    passed: checks.every(([ok]) => ok),
  };
}
