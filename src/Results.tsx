import { useState } from "react";
import "./analytics.css";
import {
  Activity,
  ArrowDownToLine,
  Timer,
  ChartNoAxesCombined,
  TriangleAlert,
  Download,
  Columns2,
  ArrowUpRight,
} from "lucide-react";
import type { Config, Frame } from "./engine";
import { num, summary, diagnosis, peak } from "./model";
const terms = ["Incoming traffic", "Throughput", "P95 latency", "Error rate"];
const colors = ["#65a6ff", "#47deb0", "#b69aff", "#ff9072"];
const units = ["req/s", "req/s", "ms", "%"];
const metrics = (f: Frame) => [f.incoming, f.throughput, f.p95, f.errors];
function chart(points: number[], i: number, index?: number) {
  const max = Math.max(...points, 1) * 1.05,
    min = Math.min(...points) * 0.78;
  const xy = points.map((v, k) => [
    (300 * k) / (points.length - 1 || 1),
    55 - (50 * (v - min)) / (max - min),
  ]);
  const d = "M" + xy.map(([x, y]) => x + "," + y).join(" L");
  const color = colors[i];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 60"
      preserveAspectRatio="none"
      className="spark"
    >
      <defs>
        <linearGradient id={"fill" + i} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity=".32" />
          <stop offset="1" stopColor={color} stopOpacity=".01" />
        </linearGradient>
      </defs>
      {[12, 33, 54].map((y) => (
        <line
          key={y}
          x1="0"
          x2="300"
          y1={y}
          y2={y}
          stroke="#29303b"
          strokeDasharray="4 5"
        />
      ))}
      <path d={d + " V60 H0 Z"} fill={"url(#fill" + i + ")"} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      {index !== undefined && xy[index] && (
        <g>
          <line
            x1={xy[index][0]}
            x2={xy[index][0]}
            y1="0"
            y2="60"
            stroke={color}
            opacity=".55"
          />
          <circle
            cx={xy[index][0]}
            cy={xy[index][1]}
            r={3}
            fill={color}
            stroke="#131c25"
          />
        </g>
      )}
    </svg>
  );
}
export type Run = { c: Config; frames: Frame[] };
export function Results({
  run,
  running,
  paused,
  dirty,
  open,
  compare,
  inspect,
}: {
  run: Run;
  running: boolean;
  paused: boolean;
  dirty: boolean;
  open: (s: string) => void;
  compare: boolean;
  inspect?: (second: number) => void;
}) {
  const { frames, c } = run,
    last = frames.at(-1);
  const [cursor, setCursor] = useState<Frame>();
  const canInspect = !!inspect && !dirty && !running;
  const sample = cursor && frames.includes(cursor) ? cursor : undefined;
  const values = sample ? metrics(sample) : last ? summary(frames) : [];
  const point = (element: HTMLElement, clientX: number) => {
    const rect = element.getBoundingClientRect();
    const fraction = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / rect.width),
    );
    return frames[Math.round(fraction * (frames.length - 1))];
  };
  return (
    <footer>
      <div className="row results">
        <h3>
          <Activity />
          Simulation results
        </h3>
        <span className={"status " + (dirty ? "stale" : "")}>
          <b />
          {running
            ? paused
              ? "Paused"
              : "Running"
            : dirty
              ? "Previous run"
              : last
                ? "Completed"
                : "Ready"}
        </span>
        {last && (
          <span className="mono muted">
            {sample?.second ?? last.second}s / {c.duration}s
          </span>
        )}
        <div className="space" />
        <button disabled={!last || running} onClick={() => open("Run details")}>
          Details
          <ArrowUpRight />
        </button>
        <button
          disabled={!compare || running}
          title={
            compare
              ? "Compare the last two simulations"
              : "Finish two simulations to compare"
          }
          onClick={() => open("Compare runs")}
        >
          <Columns2 />
          Compare
        </button>
        <button
          disabled={!last || running}
          title="Download run data"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(run, null, 2)], {
                type: "application/json",
              }),
            );
            a.download = "rushlab-run.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          <Download />
        </button>
      </div>
      <div className="stats">
        {terms.map((title, i) => {
          const Icon = [
            ArrowDownToLine,
            ChartNoAxesCombined,
            Timer,
            TriangleAlert,
          ][i];
          return (
            <div className="stat" key={i}>
              <div className="row">
                <Icon color={colors[i]} />
                {title}
                {sample && (
                  <span className="sample-time mono">{sample.second}s</span>
                )}
              </div>
              <strong className="mono">
                {last ? (i === 3 ? values[i].toFixed(2) : num(values[i])) : "—"}
                <small>{units[i]}</small>
              </strong>
              {last && (
                <div
                  className="sample-chart"
                  role="slider"
                  tabIndex={0}
                  aria-label={
                    title +
                    (canInspect
                      ? ". Use arrow keys, then Enter to inspect the selected second."
                      : ". Use arrow keys to explore the run.")
                  }
                  aria-valuemin={1}
                  aria-valuemax={last.second}
                  aria-valuenow={sample?.second ?? last.second}
                  aria-valuetext={`${sample?.second ?? last.second} seconds, ${metrics(sample ?? last)[i]} ${units[i]}`}
                  title={
                    canInspect
                      ? "Click a point to inspect that second"
                      : "Move across the chart to see each second"
                  }
                  data-replay={canInspect}
                  onPointerMove={(e) =>
                    setCursor(point(e.currentTarget, e.clientX))
                  }
                  onPointerLeave={() => setCursor(undefined)}
                  onFocus={() => setCursor(last)}
                  onBlur={() => setCursor(undefined)}
                  onClick={(e) => {
                    const frame = point(e.currentTarget, e.clientX);
                    setCursor(frame);
                    if (canInspect) inspect(frame.second);
                  }}
                  onKeyDown={(e) => {
                    const index = (sample || last).second - 1;
                    const seek: Record<string, number> = {
                      ArrowLeft: index - 1,
                      ArrowRight: index + 1,
                      ArrowUp: index + 1,
                      ArrowDown: index - 1,
                      Home: 0,
                      End: last.second - 1,
                    };
                    if (Object.hasOwn(seek, e.key)) {
                      e.preventDefault();
                      setCursor(
                        frames[
                          Math.max(0, Math.min(seek[e.key], last.second - 1))
                        ],
                      );
                    } else if (
                      canInspect &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      inspect(index + 1);
                    }
                  }}
                >
                  {chart(
                    frames.map((f) => metrics(f)[i]),
                    i,
                    sample ? sample.second - 1 : undefined,
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </footer>
  );
}
const pending = (f: Frame) => f.sent - f.completed - f.failed;
const policies = {
  round: "Round robin",
  weighted: "Weighted split",
  least: "Least outstanding",
};

function Difference({ runs, names }: { runs: Run[]; names: string[] }) {
  const [before, after] = runs.map((r) => r.frames.at(-1)!);
  const delta = after.failed - before.failed;
  const time = Math.round((after.p95 - before.p95) * 10) / 10;
  return (
    <div className="comparison-note">
      <b>
        {names[1]} vs {names[0]}
      </b>
      <div>
        {delta === 0
          ? "Same number of rejections"
          : num(Math.abs(delta)) +
            (delta < 0 ? " fewer" : " more") +
            " rejections"}
        {!!before.completed &&
          !!after.completed &&
          (time === 0
            ? " · Same P95"
            : " · P95 " +
              num(Math.abs(time)) +
              " ms " +
              (time < 0 ? "lower" : "higher"))}
      </div>
      {before.sent !== after.sent && (
        <small>
          Different traffic totals. Compare error rates as well as counts.
        </small>
      )}
    </div>
  );
}

function NodeReport({ run, name }: { run: Run; name: string }) {
  const { c, frames } = run;
  const last = frames.at(-1)!;
  const queuePeak = Math.max(
    ...frames.map((f) => Object.values(f.queued).reduce((a, b) => a + b, 0)),
  );
  const firstFailure = frames.find((f) => f.failed > 0);
  const serversDown = frames.filter((f) => f.down.length).length;
  const nodes = c.nodes.filter((n) => n.kind !== "users");
  const loss = nodes
    .slice()
    .sort((a, b) => (last.rejected[b.id] || 0) - (last.rejected[a.id] || 0))[0];
  const lossCount = (loss && last.rejected[loss.id]) || 0;
  return (
    <section className="node-report">
      <h4>{name}</h4>
      <p>
        {firstFailure && lossCount > 0 && (
          <>
            Failures began in second {firstFailure.second}. {loss.name}{" "}
            accounted for {num(lossCount)} of {num(last.failed)} lost
            requests.{" "}
          </>
        )}
        {serversDown > 0 && (
          <>At least one server was offline for {serversDown} s. </>
        )}
        {queuePeak > 0 && (
          <>Up to {num(queuePeak)} requests waited across all queues. </>
        )}
        {diagnosis(c, frames)}
      </p>
      <table>
        <thead>
          <tr>
            <th>Component</th>
            <th>Peak busy</th>
            <th>Peak queue</th>
            <th>Offline</th>
            <th>Rejected</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map((n) => {
            const offline = frames.filter((f) => f.down.includes(n.id)).length;
            const lost = last.rejected[n.id] || 0;
            return (
              <tr key={n.id}>
                <td>
                  {n.name}
                  <small>
                    {num(n.capacity)} req/s
                    {n.kind === "queue" &&
                      " · " + num(n.buffer ?? 3000) + " slots"}
                    {n.kind === "lb" && " · " + policies[n.policy ?? "round"]}
                    {n.scale &&
                      " · Pool " +
                        Math.min(...frames.map((f) => f.instances[n.id])) +
                        "–" +
                        Math.max(...frames.map((f) => f.instances[n.id])) +
                        " instances"}
                    {n.outage &&
                      " · Out " + n.outage.start + "–" + n.outage.end + " s"}
                  </small>
                </td>
                <td>{num(peak(frames, n.id))}%</td>
                <td>
                  {num(Math.max(...frames.map((f) => f.queued[n.id] || 0)))}
                </td>
                <td>{offline ? offline + " s" : "—"}</td>
                <td className={lost ? "loss" : undefined}>{num(lost)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function Table({ runs, names }: { runs: Run[]; names: string[] }) {
  if (runs.some((run) => !run.frames.length))
    return <p>Complete a run to see its measurements.</p>;
  const rows = [
    "Request rate",
    "Pattern",
    "Reads / writes",
    "Cache hit rate",
    "Components",
    "Duration",
    ...terms,
    "Sent",
    "Completed",
    "Rejected",
    "In flight at end",
    "Network losses",
    "Maximum pool size",
    "Circuit open (sampled)",
  ];
  const cols = runs.map(({ c, frames }) => {
    const f = frames.at(-1)!;
    return [
      num(c.rate) + " req/s",
      c.pattern,
      c.reads + "% / " + (100 - c.reads) + "%",
      c.nodes.some((n) => n.kind === "cache" || n.kind === "cdn")
        ? c.hit + "%"
        : "—",
      c.nodes.length,
      f.second + " s",
      ...summary(frames).map((v, i) =>
        i === 2 && !f.completed
          ? "—"
          : (i === 3 ? f.errors.toFixed(2) : num(v)) + " " + units[i],
      ),
      num(f.sent),
      num(f.completed),
      num(f.failed),
      num(pending(f)),
      num(f.lost),
      Math.max(...frames.map((x) => Math.max(...Object.values(x.instances)))),
      frames.filter((x) => x.open.length).length + " s",
    ];
  });
  return (
    <section className="run-report">
      {runs.length === 2 && <Difference runs={runs} names={names} />}
      <table className="run-summary">
        <thead>
          <tr>
            <th>Metric</th>
            {names.map((name, j) => (
              <th key={j}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row}>
              <td>{row}</td>
              {cols.map((col, j) => (
                <td
                  key={j}
                  className={
                    j > 0 && col[i] !== cols[0][i] ? "changed" : undefined
                  }
                >
                  {col[i]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {runs.map((run, j) => (
        <NodeReport key={j} run={run} name={names[j]} />
      ))}
      <p className="definitions">
        Traffic and throughput are averages. P95 is the time within which 95% of
        completed requests finished. Rejections include requests lost during
        outages. In-flight requests are still being processed or waiting when
        the run ends. Peak queue is the largest waiting count sampled at
        one-second intervals.
      </p>
    </section>
  );
}
