import { useRef, useState } from "react";
import {
  MousePointer2,
  Hand,
  Unplug,
  Undo2,
  Redo2,
  Trash2,
  Minus,
  Plus,
  Scan,
  Waypoints,
} from "lucide-react";
import type { Config, Block, Frame } from "./engine";
import { Art, meta } from "./art";
import { block, num, peak } from "./model";
type Props = {
  c: Config;
  change: (c: Config) => void;
  pick: (id: string) => void;
  sel: string;
  frames: Frame[];
  running: boolean;
  paused: boolean;
  undo?: () => void;
  redo?: () => void;
};
export function Canvas({
  c,
  change,
  pick,
  sel,
  frames,
  running,
  paused,
  undo,
  redo,
}: Props) {
  const [tool, setTool] = useState("Select"),
    [wire, setWire] = useState(""),
    [edge, setEdge] = useState(-1);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 }),
    [ghost, setGhost] = useState<Block>();
  const drag = useRef<
    { x: number; y: number; n?: Block; v: typeof view } | undefined
  >(undefined);
  const svg = useRef<SVGSVGElement>(null);
  const { x, y, z } = view;
  const point = (e: { clientX: number; clientY: number }) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
  const nodes = c.nodes.map((n) => (ghost?.id === n.id ? ghost : n));
  function select(id = "") {
    pick(id);
    setEdge(-1);
  }
  function mode(t: string) {
    setTool(t);
    setWire("");
    select();
  }
  function activate(id: string) {
    if (tool !== "Connect") {
      select(id);
      return;
    }
    if (!wire) {
      setWire(id);
      return;
    }
    if (
      c.nodes.some((n) => n.id === wire) &&
      wire !== id &&
      !c.edges.some(([a, b]) => a === wire && b === id)
    )
      change({ ...c, edges: [...c.edges, [wire, id]] });
    setWire("");
  }
  function remove() {
    if (sel)
      change({
        ...c,
        nodes: c.nodes.filter((n) => n.id !== sel),
        edges: c.edges.filter((p) => !p.includes(sel)),
      });
    else if (edge >= 0)
      change({ ...c, edges: c.edges.filter((_, i) => i !== edge) });
    mode("Select");
  }
  const zoom = (k: number) =>
    setView({
      ...view,
      z: Math.min(2, Math.max(0.4, Math.round((z + k) * 10) / 10)),
    });
  const transX = x + 470 - 470 / z,
    transY = y + 260 - 260 / z;
  return (
    <section
      className={"canvas " + tool}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const kind = e.dataTransfer.getData(
          "application/rush",
        ) as Block["kind"];
        if (!Object.hasOwn(meta, kind) || c.nodes.length >= 64) return;
        const p = point(e),
          n = block(Math.random().toString(36).slice(2), kind, p.x, p.y);
        change({ ...c, nodes: [...nodes, n] });
        mode("Select");
        select(n.id);
      }}
    >
      <div className="tools floating">
        {(
          [
            ["Select", MousePointer2],
            ["Pan", Hand],
            ["Connect", Waypoints],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            title={name}
            className={tool === name ? "active" : ""}
            onClick={() => mode(name)}
          >
            <Icon fill={name === "Select" ? "currentColor" : "none"} />
          </button>
        ))}
        <i />
        <button
          title="Undo"
          disabled={!undo}
          onClick={() => {
            mode("Select");
            undo?.();
          }}
        >
          <Undo2 />
        </button>
        <button
          title="Redo"
          disabled={!redo}
          onClick={() => {
            mode("Select");
            redo?.();
          }}
        >
          <Redo2 />
        </button>
        <i />
        <button
          title="Delete selection"
          disabled={!sel && (edge < 0 || !c.edges[edge])}
          onClick={remove}
        >
          <Trash2 />
        </button>
      </div>
      {tool === "Connect" && (
        <span className="hint">
          {wire
            ? "Choose a destination"
            : "Choose a source, then a destination"}
        </span>
      )}
      <svg
        ref={svg}
        className="graph"
        viewBox={`${transX} ${transY} ${940 / z} ${520 / z}`}
        onPointerDown={(e) => {
          if (tool === "Connect") setWire("");
          const p = point(e);
          drag.current = { x: p.x, y: p.y, v: view };
          select();
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const p = point(e);
          if (d.n)
            setGhost({ ...d.n, x: d.n.x + p.x - d.x, y: d.n.y + p.y - d.y });
          else setView({ ...view, x: x + d.x - p.x, y: y + d.y - p.y });
        }}
        onPointerLeave={() => {
          if (ghost) change({ ...c, nodes });
          setGhost(undefined);
          drag.current = undefined;
        }}
        onPointerUp={() => {
          if (ghost) change({ ...c, nodes });
          setGhost(undefined);
          drag.current = undefined;
        }}
      >
        {c.edges.map(([a, b], i) => {
          const p = nodes.find((n) => n.id === a)!,
            q = nodes.find((n) => n.id === b)!;
          const s = q.x >= p.x ? 1 : -1,
            ax = p.x + s * 50,
            bx = q.x - s * 50,
            ay = p.y - 18,
            by = q.y - 18,
            m = (ax + bx) / 2;
          const d = `M${ax} ${ay} C${m + 20 * s} ${ay}, ${m - 20 * s} ${by}, ${bx} ${by}`;
          return (
            <g
              key={a + ":" + b}
              opacity={
                running &&
                frames.at(-1)?.down.some((id) => id === a || id === b)
                  ? 0.16
                  : 1
              }
              onPointerDown={(e) => {
                e.stopPropagation();
                pick("");
                setEdge(i);
              }}
              style={{ cursor: "pointer" }}
            >
              <path d={d} stroke="transparent" strokeWidth="20" fill="none" />
              <path
                d={d}
                fill="none"
                stroke={edge === i ? "#fff" : "#49887f"}
                strokeWidth={edge === i ? 3 : 2}
              />
              <path
                d={d}
                fill="none"
                stroke="#69f7d4"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="4 39"
                className={running ? "fast" : "flow"}
                style={{
                  animationPlayState: paused && running ? "paused" : "running",
                }}
              />
              <circle
                cx={ax}
                cy={ay}
                r="4"
                stroke="#61d7b9"
                strokeWidth="2"
                fill="#122423"
              />
              <path
                d={`M${bx - s * 7} ${by - 6}l${s * 9} 6 -${s * 9} 6Z`}
                fill="#7cf8d7"
              />
            </g>
          );
        })}
        {!nodes.length && (
          <text
            x="470"
            y="260"
            fill="#899399"
            fontSize="19"
            textAnchor="middle"
          >
            Drag a component here to start
          </text>
        )}
        {nodes.map((n) => {
          const offline = running && frames.at(-1)?.down.includes(n.id);
          const val = frames.length
            ? running
              ? frames.at(-1)!.util[n.id]
              : peak(frames, n.id)
            : 0;
          const color =
            val >= 98 ? "#ff8173" : val >= 85 ? "#ffbf65" : "#53dbb6";
          return (
            <g
              key={n.id}
              role="button"
              aria-label={n.name}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") activate(n.id);
              }}
              className="node"
              transform={`translate(${n.x},${n.y})`}
              onPointerDown={(e) => {
                if (tool === "Pan") return;
                e.stopPropagation();
                activate(n.id);
                if (tool === "Select") {
                  svg.current?.setPointerCapture(e.pointerId);
                  const p = point(e);
                  drag.current = { x: p.x, y: p.y, n, v: view };
                }
              }}
            >
              <rect
                x="-69"
                y="-76"
                width="138"
                height="152"
                rx="15"
                className={
                  sel === n.id || wire === n.id ? "picked" : "hoverbox"
                }
              />
              {n.scale && !n.outage && (
                <text y="-68" fontSize="15" fill="#5de9bb" textAnchor="middle">
                  {frames.at(-1)?.instances[n.id] ?? n.scale.min} instances
                </text>
              )}
              {n.outage && (
                <g transform="translate(0,-76)">
                  <rect
                    x="-42"
                    y="-15"
                    rx="8"
                    width="84"
                    height="21"
                    fill={offline ? "#c53437" : "#48322c"}
                  />
                  <text
                    textAnchor="middle"
                    fill={offline ? "white" : "#ffb091"}
                    fontSize="13"
                  >
                    {offline
                      ? "OFFLINE"
                      : n.outage.start + "–" + n.outage.end + "s off"}
                  </text>
                </g>
              )}
              <foreignObject
                opacity={offline ? 0.28 : 1}
                x="-48"
                y="-66"
                width="96"
                height="96"
                pointerEvents="none"
              >
                <Art kind={n.kind} />
              </foreignObject>
              <text
                y="44"
                fill="#f4f6fa"
                fontWeight="600"
                fontSize="16"
                textAnchor="middle"
              >
                {n.name.length > 17 ? n.name.slice(0, 16) + "…" : n.name}
              </text>
              <text
                y="65"
                fill={frames.length && n.kind !== "users" ? color : "#a5adbb"}
                fontSize="14"
                className="mono"
                textAnchor="middle"
              >
                {offline
                  ? "Offline"
                  : running && frames.at(-1)?.open.includes(n.id)
                    ? "Open"
                    : (n.kind === "queue" || n.kind === "broker") &&
                        frames.length
                      ? num(
                          running
                            ? frames.at(-1)!.queued[n.id]
                            : Math.max(...frames.map((f) => f.queued[n.id])),
                        ) + (running ? " waiting" : " peak queue")
                      : n.kind === "users"
                        ? num(
                            (running ? frames.at(-1)!.incoming : c.rate) /
                              nodes.filter((node) => node.kind === "users")
                                .length,
                          ) + " req/s"
                        : frames.length
                          ? Math.round(val) + "% " + (running ? "busy" : "peak")
                          : num(n.capacity) + " req/s"}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="zoom floating">
        <button title="Zoom out" onClick={() => zoom(-0.1)}>
          <Minus />
        </button>
        <span className="mono">{Math.round(z * 100)}%</span>
        <button title="Zoom in" onClick={() => zoom(0.1)}>
          <Plus />
        </button>
        <i />
        <button
          title="Recenter"
          onClick={() => {
            const xs = nodes.map((n) => n.x),
              ys = nodes.map((n) => n.y);
            const left = Math.min(90, ...xs),
              right = Math.max(850, ...xs),
              top = Math.min(133, ...ys),
              bottom = Math.max(387, ...ys);
            setView({
              x: (left + right) / 2 - 470,
              y: (top + bottom) / 2 - 260,
              z: Math.min(
                1,
                940 / (right - left + 165),
                520 / (bottom - top + 255),
              ),
            });
          }}
        >
          <Scan />
        </button>
      </div>
      {edge >= 0 && c.edges[edge] && (
        <button className="disconnect" onClick={remove}>
          <Unplug />
          Disconnect
        </button>
      )}
    </section>
  );
}
