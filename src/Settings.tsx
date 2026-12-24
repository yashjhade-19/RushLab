import { useState } from "react";
import { RotateCcw, SlidersHorizontal, X, Trash2 } from "lucide-react";
import type { Block, Config } from "./engine";
import { meta } from "./art";
import { num, initial } from "./model";
import "./inspector.css";

const policies = {
  round: [
    "Round robin",
    "Take turns sending requests to each available server.",
  ],
  least: [
    "Least outstanding",
    "Choose the server with the fewest unfinished requests.",
  ],
  weighted: [
    "Weighted by capacity",
    "Give a server twice as many requests if it can process twice as many per second.",
  ],
};

function NumberField({
  value,
  min,
  onChange,
}: {
  value: number;
  min: number;
  onChange: (value: number) => void;
}) {
  const [empty, setEmpty] = useState(false);
  return (
    <input
      type="number"
      min={min}
      max={100000}
      value={empty ? "" : value}
      onChange={(e) => {
        setEmpty(e.target.value === "");
        if (e.target.value !== "")
          onChange(
            Math.max(min, Math.min(100000, Math.floor(e.target.valueAsNumber))),
          );
      }}
      onBlur={() => setEmpty(false)}
    />
  );
}

function Outage({
  duration,
  outage,
  set,
}: {
  duration: number;
  outage: Block["outage"];
  set: (value: Block["outage"]) => void;
}) {
  const times = Array.from({ length: duration + 1 }, (_, i) => (
    <option key={i} value={i}>
      {i}s
    </option>
  ));
  return (
    <div className="failure-plan">
      <label className="row">
        Simulate outage
        <span className="space" />
        <input
          type="checkbox"
          role="switch"
          checked={!!outage}
          onChange={(e) =>
            set(
              e.target.checked
                ? {
                    start: Math.floor(duration / 3),
                    end: Math.ceil((2 * duration) / 3),
                  }
                : undefined,
            )
          }
        />
      </label>
      {outage ? (
        <>
          <div className="failure-times">
            <label>
              Offline at
              <select
                value={outage.start}
                onChange={(e) => set({ ...outage, start: +e.target.value })}
              >
                {times.slice(0, outage.end)}
              </select>
            </label>
            <label>
              Recover at
              <select
                value={outage.end}
                onChange={(e) => set({ ...outage, end: +e.target.value })}
              >
                {times.slice(outage.start + 1)}
              </select>
            </label>
          </div>
          <div className="failure-timeline">
            <div
              style={{
                marginLeft: (100 * outage.start) / duration + "%",
                width: (100 * (outage.end - outage.start)) / duration + "%",
              }}
            />
          </div>
          <p>
            Offline for {outage.end - outage.start} of {duration} seconds.
            Unfinished requests fail. A load balancer can redirect new requests.
          </p>
        </>
      ) : (
        <p>
          Schedule downtime for this component and compare the result with a
          healthy run.
        </p>
      )}
    </div>
  );
}

function Slider({
  label,
  value,
  max,
  min = 0,
  step = 5,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  step?: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  return (
    <label className="slider">
      <div className="row">
        {label}
        <div className="space" />
        <span className="mono">
          {num(value)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        style={{
          background: `linear-gradient(90deg,var(--mint) ${(100 * (value - min)) / (max - min)}%,#333b46 0)`,
        }}
        onChange={(e) => onChange(+e.target.value)}
      />
      <div className="ends mono">
        <span>
          {num(min)}
          {unit}
        </span>
        <span>
          {num(max)}
          {unit}
        </span>
      </div>
    </label>
  );
}
export function Settings({
  c,
  edit,
  benchmark,
  n,
  close,
}: {
  c: Config;
  benchmark: () => void;
  edit: (v: Partial<Config>) => void;
  n?: Block;
  close: () => void;
}) {
  function patch(v: Partial<Block>) {
    edit({ nodes: c.nodes.map((b) => (n === b ? { ...b, ...v } : b)) });
  }
  // Keep the chosen outage if possible, otherwise move it inside the shorter run.
  function setDuration(duration: number, reset = false) {
    const nodes = c.nodes.map((b) => {
      if (!b.outage || b.outage.end <= duration) return b;
      const scale = duration / c.duration;
      const start = Math.floor(b.outage.start * scale);
      const end = Math.max(start + 1, Math.round(b.outage.end * scale));
      return {
        ...b,
        outage: { start, end },
      };
    });
    edit({
      ...(reset ? initial : {}),
      network: reset
        ? undefined
        : c.network
          ? {
              ...c.network,
              start: Math.min(c.network.start, duration - 1),
              end: Math.min(c.network.end, duration),
            }
          : undefined,
      duration,
      nodes,
      edges: c.edges,
    });
  }
  const hit = (
    <Slider
      label="Cache hit rate"
      value={c.hit}
      max={100}
      unit="%"
      onChange={(hit) => edit({ hit })}
    />
  );
  const load = (
    <Slider
      label="Requests / sec"
      value={c.rate}
      min={100}
      max={5000}
      unit=""
      step={100}
      onChange={(rate) => edit({ rate })}
    />
  );
  if (n) {
    const { icon: Icon, color, title, help } = meta[n.kind];
    return (
      <aside key={n.id} className="settings component-inspector">
        <h3>
          <Icon color={color} />
          {title}
          <div className="space" />
          <button title="Close inspector" onClick={close}>
            <X />
          </button>
        </h3>
        <p>{help}</p>
        <label>
          Display name
          <input
            type="text"
            maxLength={30}
            value={n.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        {n.kind === "users" ? (
          load
        ) : (
          <label>
            {n.kind === "queue" ? "Consumer rate (jobs/s)" : "Capacity (req/s)"}
            <NumberField
              value={n.capacity}
              min={1}
              onChange={(capacity) => patch({ capacity })}
            />
          </label>
        )}
        {(n.kind === "cache" || n.kind === "cdn") && hit}
        {(n.kind === "queue" || n.kind === "broker") && (
          <>
            <label>
              Waiting jobs limit
              <NumberField
                value={n.buffer ?? 3000}
                min={0}
                onChange={(buffer) => patch({ buffer })}
              />
            </label>
            <p>A full queue rejects new jobs. Set zero to disable waiting.</p>
          </>
        )}
        {n.kind === "server" && (
          <div className="advanced">
            <label>
              <input
                type="checkbox"
                checked={!!n.scale}
                onChange={(e) =>
                  patch({
                    scale: e.target.checked
                      ? { min: 1, max: 5, up: 75, down: 25, delay: 2 }
                      : undefined,
                  })
                }
              />{" "}
              Automatic scaling
            </label>
            {n.scale && (
              <>
                <p>
                  Capacity is per instance. The pool adds or removes one
                  instance after the configured delay.
                </p>
                {(["min", "max", "up", "down", "delay"] as const).map(
                  (field, i) => (
                    <label key={field}>
                      {
                        [
                          "Minimum instances",
                          "Maximum instances",
                          "Scale up at (%)",
                          "Scale down at (%)",
                          "Startup delay (s)",
                        ][i]
                      }
                      <NumberField
                        min={field === "down" ? 0 : 1}
                        value={n.scale![field]}
                        onChange={(v) =>
                          patch({ scale: { ...n.scale!, [field]: v } })
                        }
                      />
                    </label>
                  ),
                )}
              </>
            )}
          </div>
        )}
        {n.kind !== "users" && (
          <Outage
            duration={c.duration}
            outage={n.outage}
            set={(outage) => patch({ outage })}
          />
        )}
        {n.kind === "lb" && (
          <>
            <label>
              Routing policy
              <select
                value={n.policy ?? "round"}
                onChange={(e) =>
                  patch({ policy: e.target.value as Block["policy"] })
                }
              >
                {Object.entries(policies).map(([value, [label]]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <p>{policies[n.policy ?? "round"][1]}</p>
            <button className="choice" onClick={benchmark}>
              Compare policies
            </button>
          </>
        )}
        <button
          className="remove"
          onClick={() => {
            edit({
              nodes: c.nodes.filter((x) => x !== n),
              edges: c.edges.filter((p) => !p.includes(n.id)),
            });
            close();
          }}
        >
          <Trash2 />
          Remove component
        </button>
      </aside>
    );
  }
  return (
    <aside className="settings">
      <h3>
        <SlidersHorizontal />
        Traffic settings
        <div className="space" />
        <button
          title="Reset traffic"
          onClick={() => setDuration(initial.duration, true)}
        >
          <RotateCcw />
        </button>
      </h3>
      {load}
      <label>Traffic pattern</label>
      <div className="patterns">
        {(["steady", "ramp", "spike"] as const).map((pattern, i) => (
          <button
            key={pattern}
            onClick={() => edit({ pattern })}
            className={c.pattern === pattern ? "active" : ""}
          >
            <svg viewBox="0 0 32 18">
              <path
                d={["M1 10H31", "M1 16L31 2", "M1 15H9L15 2L21 15H31"][i]}
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinejoin="round"
              />
            </svg>
            {pattern}
          </button>
        ))}
      </div>
      <label>Duration</label>
      <div className="dur">
        {[10, 20, 30, 60].map((duration) => (
          <button
            key={duration}
            onClick={() => setDuration(duration)}
            className={c.duration === duration ? "active" : ""}
          >
            {duration}s
          </button>
        ))}
      </div>
      <hr />
      <Slider
        label="Read share"
        value={c.reads}
        max={100}
        unit="%"
        onChange={(reads) => edit({ reads })}
      />
      {c.nodes.some((n) => n.kind === "cache" || n.kind === "cdn") && hit}
      <div className="advanced">
        <label>
          <input
            type="checkbox"
            checked={!!c.network}
            onChange={(e) =>
              edit({
                network: e.target.checked
                  ? { start: 0, end: c.duration, loss: 5, delayMs: 200 }
                  : undefined,
              })
            }
          />{" "}
          Network fault
        </label>
        {c.network &&
          (["start", "end", "loss", "delayMs"] as const).map((field, i) => (
            <label key={field}>
              {
                [
                  "Start second",
                  "End second",
                  "Packet loss (%)",
                  "Added delay (ms)",
                ][i]
              }
              <NumberField
                min={0}
                value={c.network![field]}
                onChange={(v) =>
                  edit({ network: { ...c.network!, [field]: v } })
                }
              />
            </label>
          ))}
      </div>
    </aside>
  );
}
