import {
  Users,
  Route,
  Gauge,
  Globe2,
  ArrowLeftRight,
  RadioTower,
  Cpu,
  Copy,
  Split,
  Box,
  Cable,
  Unplug,
  Server,
  Database,
  Layers,
  Network,
  ListOrdered,
} from "lucide-react";
import type { Block } from "./engine";
export const meta = {
  gateway: {
    title: "API gateway",
    icon: Route,
    color: "#7dbafa",
    cap: 4000,
    help: "Routes incoming API requests to services, with a small processing delay.",
  },
  limiter: {
    title: "Rate limiter",
    icon: Gauge,
    color: "#ffaf50",
    cap: 1200,
    help: "Rejects requests beyond its per-second allowance before they can overload the next service.",
  },
  cdn: {
    title: "CDN",
    icon: Globe2,
    color: "#85b0ff",
    cap: 4500,
    help: "A content delivery network serves read hits near users and forwards writes and misses to the origin.",
  },
  proxy: {
    title: "Reverse proxy",
    icon: ArrowLeftRight,
    color: "#ae92ff",
    cap: 4000,
    help: "Forwards requests across healthy destinations and skips offline nodes.",
  },
  broker: {
    title: "Event broker",
    icon: RadioTower,
    color: "#cd96ee",
    cap: 1600,
    help: "Buffers a stream of jobs in order until workers can take them. Model a single Kafka-style partition here.",
  },
  worker: {
    title: "Worker",
    icon: Cpu,
    color: "#44e3ac",
    cap: 1000,
    help: "Processes background jobs before writing results to storage.",
  },
  replica: {
    title: "Read replica",
    icon: Copy,
    color: "#6bd8de",
    cap: 900,
    help: "Handles reads alongside a primary database. Writes and fallback reads reach the primary.",
  },
  shard: {
    title: "Database shard",
    icon: Split,
    color: "#feb66d",
    cap: 900,
    help: "Stores one partition. Connect multiple shards to distribute requests evenly.",
  },
  storage: {
    title: "Object storage",
    icon: Box,
    color: "#cca6ff",
    cap: 1200,
    help: "Stores objects such as files. Pair with a CDN to reduce origin requests.",
  },
  socket: {
    title: "WebSocket",
    icon: Cable,
    color: "#8fafef",
    cap: 1400,
    help: "Processes messages. Each simulated request models one message, not an open connection.",
  },
  breaker: {
    title: "Circuit breaker",
    icon: Unplug,
    color: "#f59279",
    cap: 2500,
    help: "After a downstream rejection, stops forwarding for two seconds, then probes the service again.",
  },
  users: {
    title: "Users",
    color: "#69aaff",
    icon: Users,
    cap: 0,
    help: "Generates requests at the rate in Traffic settings. Multiple groups split that traffic.",
  },
  lb: {
    title: "Load balancer",
    color: "#af90ff",
    icon: Network,
    cap: 5000,
    help: "Sends each request to a healthy server. Choose how to share the work.",
  },
  server: {
    title: "API server",
    color: "#43e1be",
    icon: Server,
    cap: 1200,
    help: "Runs the application logic for each request. Add parallel servers to share the work.",
  },
  cache: {
    title: "Redis cache",
    color: "#ff777f",
    icon: Layers,
    cap: 4000,
    help: "Serves a fraction of reads. Writes and missed reads continue to the database.",
  },
  queue: {
    title: "Message queue",
    color: "#65d2ff",
    icon: ListOrdered,
    cap: 1000,
    help: "Holds jobs in arrival order while workers catch up. Larger buffers can reduce loss, but increase waiting time.",
  },
  db: {
    title: "Database",
    color: "#ffba55",
    icon: Database,
    cap: 800,
    help: "Handles one operation per write or uncached read. Parallel databases model partitioning.",
  },
};
export function Art({ kind }: { kind: Block["kind"] }) {
  const { color, icon: Glyph } = meta[kind];
  const plate = (y: number, d: number, slot = false) => (
    <g key={y} transform={"translate(0 " + y + ")"}>
      <path
        d={`M10 0 L50 -19 L90 0 v${d} Q90 ${d + 3} 86 ${d + 5} L55 ${d + 21} Q50 ${d + 24} 45 ${d + 21} L14 ${d + 5} Q10 ${d + 3} 10 ${d}Z`}
        fill={"url(#side" + kind + ")"}
      />
      <path
        d="M14 -4 L45 -19 Q50 -22 55 -19 L86 -4 Q94 0 86 4 L55 20 Q50 23 45 20 L14 4 Q6 0 14 -4"
        fill={"url(#top" + kind + ")"}
        stroke={color}
        strokeWidth="1.1"
      />
      {slot && (
        <g transform="matrix(1 .49 0 1 16 9)">
          <rect width="24" height="3" rx="1.5" fill="#063731" />
          <circle cx="27" cy="1.6" r="1.5" fill="#cefff0" />
        </g>
      )}
    </g>
  );
  return (
    <svg
      viewBox="0 0 100 100"
      width="100%"
      style={{ display: "block", filter: "drop-shadow(0 5px 7px #0007)" }}
    >
      <defs>
        <linearGradient id={"side" + kind}>
          <stop stopColor={color} />
          <stop offset=".49" stopColor={color} />
          <stop offset=".51" stopColor={color} stopOpacity=".59" />
          <stop offset="1" stopColor={color} stopOpacity=".8" />
        </linearGradient>
        <linearGradient id={"top" + kind} x2=".8" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".72" stopColor={color} />
        </linearGradient>
        <linearGradient id={"body" + kind} x2="0" y2="1">
          <stop stopColor={color} />
          <stop offset="1" stopColor="#2360cf" />
        </linearGradient>
      </defs>
      {[
        "gateway",
        "limiter",
        "cdn",
        "proxy",
        "broker",
        "worker",
        "replica",
        "shard",
        "storage",
        "socket",
        "breaker",
      ].includes(kind) && (
        <>
          {plate(59, 10)}
          {plate(45, 9)}
          <rect
            x="23"
            y="8"
            width="54"
            height="50"
            rx="13"
            fill="#152232"
            stroke={color}
            strokeWidth="3"
          />
          <Glyph x={34} y={17} width={32} height={32} color={color} />
        </>
      )}
      {kind === "server" && (
        <>
          {[55, 39, 23].map((y) => plate(y, 13, true))}
          <path d="M34 21l16 -8 16 8 -16 8Z" fill="#187764" opacity=".45" />
        </>
      )}
      {kind === "lb" && (
        <>
          {plate(52, 12)}
          {plate(36, 11)}
          <g
            stroke="#412087"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            <path d="M34 44L50 36V28M50 36H66M44 30L50 26 56 30M62 32L69 36 62 40" />
          </g>
        </>
      )}
      {kind === "cache" && (
        <>
          {[60, 45, 30].map((y) => plate(y, 8))}
          <g fill="#902538">
            <ellipse cx="41" cy="28" rx="9" ry="4.5" />
            <path d="M60 32l10 -6 -13 -2zM42 38l10 -5 10 5 -10 5z" />
          </g>
        </>
      )}
      {kind === "queue" && (
        <>
          {plate(56, 10)}
          {[0, 1, 2].map((i) => (
            <g
              key={i}
              transform={`translate(${15 + 13 * i},${39 - 7 * i}) skewY(25)`}
            >
              <rect
                width="42"
                height="30"
                rx="4"
                fill="url(#topqueue)"
                stroke="#0b6992"
                strokeWidth="1.8"
              />
              <path
                d="M3 4L21 17L39 4"
                stroke="#1978a8"
                strokeWidth="2.5"
                fill="none"
              />
            </g>
          ))}
        </>
      )}
      {kind === "db" && (
        <>
          {[59, 41, 23].map((y) => (
            <g key={y}>
              <path
                d={`M16 ${y} v15 a34 14 0 0 0 68 0 v-15`}
                fill="url(#sidedb)"
              />
              <ellipse
                cx="50"
                cy={y}
                rx="34"
                ry="14"
                fill="url(#topdb)"
                stroke="#ffcf80"
              />
            </g>
          ))}
        </>
      )}
      {kind === "users" &&
        [
          [25, 38],
          [75, 38],
          [50, 54],
        ].map(([x, y]) => (
          <g
            key={x}
            transform={`translate(${x},${y})`}
            stroke="#102546"
            strokeWidth="2"
          >
            <path
              d="M-22 22 C-22 -7 22 -7 22 22 Q22 32 0 32 Q-22 32 -22 22"
              fill="url(#bodyusers)"
            />
            <circle cy="-7" r="13" fill="url(#topusers)" />
          </g>
        ))}
    </svg>
  );
}
