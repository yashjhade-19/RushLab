import { useState, useRef } from "react";
import { Clipboard, Download } from "lucide-react";
import { readDesign, exportConfig } from "./Projects";
import { Art } from "./art";
import { validate, type Config } from "./engine";
import { num } from "./model";
import { keep, readLocal } from "./Shell";

type Make = { create: (name: string, c: Config) => void };
export function SharedCopy({
  hash,
  create,
  close,
}: Make & { hash: string; close: () => void }) {
  let design: Config;
  try {
    if (!hash.startsWith("#design=") || hash.length > 100000) throw Error();
    design = readDesign(decodeURIComponent(hash.slice(8)));
  } catch {
    return (
      <p role="alert">
        This link is incomplete or invalid. Ask for a new link or a design JSON
        file.
      </p>
    );
  }
  return (
    <>
      <p>
        This design has {design.nodes.length} components and {num(design.rate)}{" "}
        peak requests per second. Opening it creates a separate workspace.
      </p>
      <div className="row">
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          onClick={() => create("Shared design", design)}
        >
          Open a copy
        </button>
      </div>
    </>
  );
}

function download(blob: Blob, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rushlab-diagram." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function mermaid(c: Config) {
  const index = (id: string) => "node" + c.nodes.findIndex((n) => n.id === id);
  return [
    "flowchart LR",
    ...c.nodes.map(
      (n) =>
        "  " +
        index(n.id) +
        '["' +
        (n.name.replace(/[^a-zA-Z0-9 _.-]/g, " ") || n.kind) +
        '"]',
    ),
    ...c.edges.map(([a, b]) => "  " + index(a) + " --> " + index(b)),
  ].join("\n");
}
export function Share({
  name,
  c,
  report,
}: {
  name: string;
  c: Config;
  report: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [notice, tell] = useState("");
  const error = validate(c);
  const link =
    location.href.split("#")[0] +
    "#design=" +
    encodeURIComponent(JSON.stringify(c));
  const xs = c.nodes.map((n) => n.x),
    ys = c.nodes.map((n) => n.y);
  const left = Math.min(...xs) - 104,
    top = Math.min(...ys) - 116;
  const width = Math.max(430, Math.max(...xs) - left + 104),
    height = Math.max(...ys) - top + 100;
  const scale = Math.min(2, 3200 / Math.max(width, height));
  async function image(png: boolean) {
    if (!svg.current) return;
    const blob = new Blob(
      [new XMLSerializer().serializeToString(svg.current)],
      { type: "image/svg+xml;charset=utf-8" },
    );
    if (!png) return download(blob, "svg");
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) =>
        b ? download(b, "png") : tell("PNG export failed. Try SVG."),
      );
    } catch {
      tell("PNG export failed. Try SVG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (!c.nodes.length)
    return <p>Add components to the canvas before sharing.</p>;
  return (
    <>
      <div className="exportPreview">
        <svg
          ref={svg}
          xmlns="http://www.w3.org/2000/svg"
          width={width}
          height={height}
          viewBox={[left, top, width, height].join(" ")}
        >
          <rect x={left} y={top} width={width} height={height} fill="#10171f" />
          <text
            x={left + 20}
            y={top + 30}
            fill="#60ecc0"
            fontFamily="Arial"
            fontSize="16"
            fontWeight="bold"
          >
            RushLab · {name} · {num(c.rate)} req/s
          </text>
          {c.edges.map(([a, b]) => {
            const u = c.nodes.find((n) => n.id === a)!,
              v = c.nodes.find((n) => n.id === b)!;
            return (
              <g key={a + "-" + b}>
                <path
                  d={"M " + u.x + " " + u.y + " L " + v.x + " " + v.y}
                  stroke="#4d9f90"
                  strokeWidth="3"
                />
                <path
                  d="M-7 -6L6 0L-7 6Z"
                  fill="#70ffdc"
                  transform={
                    "translate(" +
                    (u.x + v.x) / 2 +
                    " " +
                    (u.y + v.y) / 2 +
                    ") rotate(" +
                    (Math.atan2(v.y - u.y, v.x - u.x) * 180) / Math.PI +
                    ")"
                  }
                />
              </g>
            );
          })}
          {c.nodes.map((n) => (
            <g key={n.id} fontFamily="Arial" textAnchor="middle">
              <circle cx={n.x} cy={n.y} r="48" fill="#17212c" />
              <svg x={n.x - 45} y={n.y - 45} width="90" height="90">
                <Art kind={n.kind} />
              </svg>
              <text x={n.x} y={n.y + 61} fontSize="14" fill="#eef5ff">
                {n.name.length > 20 ? n.name.slice(0, 18) + "…" : n.name}
              </text>
              <text x={n.x} y={n.y + 79} fontSize="12" fill="#aab7c9">
                {n.kind === "users" ? "Traffic" : num(n.capacity) + " req/s"}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="row projectActions">
        <button onClick={() => image(true)}>
          <Download />
          PNG
        </button>
        <button onClick={() => image(false)}>SVG</button>
        <button
          onClick={() =>
            download(new Blob([mermaid(c)], { type: "text/plain" }), "mmd")
          }
        >
          Mermaid
        </button>
        <button disabled={!!error} onClick={() => exportConfig(c)}>
          JSON
        </button>
        <button disabled={!!error} onClick={report}>
          Print report / PDF
        </button>
      </div>
      {error ? (
        <p>Complete the design to share an editable copy. {error}</p>
      ) : location.protocol === "file:" ? (
        <p>
          Send the JSON file to share an editable copy offline. Links are
          available in the web app.
        </p>
      ) : (
        <>
          <p>
            The link contains the design and component names. Anyone with the
            link can open a copy. Use JSON if a messaging service shortens it.
          </p>
          <div className="row">
            <input
              type="text"
              aria-label="Design URL"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  tell("Link copied.");
                } catch {
                  tell("Select the URL and copy it manually.");
                }
              }}
            >
              <Clipboard />
              Copy link
            </button>
          </div>
        </>
      )}
      <p role="status">{notice}</p>
    </>
  );
}
type Snapshot = {
  c: Config;
  name: string;
  date: string;
  completed: number;
  p95: number;
  failed: number;
};
export function remember(
  profile: string,
  name: string,
  c: Config,
  f: { completed: number; p95: number; failed: number },
) {
  const key = "rushlab.history." + profile;
  const item = {
    name,
    c,
    date: new Date().toLocaleString(),
    completed: f.completed,
    p95: f.p95,
    failed: f.failed,
  };
  return keep(key, [item, ...readLocal<Snapshot[]>(key, []).slice(0, 11)]);
}
export function HistoryList({
  profile,
  c,
  create,
  compare,
}: Make & { profile: string; c: Config; compare: (other: Config) => void }) {
  const snapshots = readLocal<Snapshot[]>("rushlab.history." + profile, []);
  return (
    <>
      <p>
        The last 12 manual runs for this profile appear here. Restore a copy or
        compare a run with the current design.
      </p>
      {!snapshots.length && (
        <p>No runs yet. Use Run simulation in the studio.</p>
      )}
      {snapshots.map((s, i) => (
        <div key={i} className="card">
          <h3>{s.name}</h3>
          <p>
            {s.date} · {num(s.c.rate)} req/s · {num(s.completed)} completed ·{" "}
            {num(s.failed)} lost · {s.p95} ms P95
          </p>
          <div className="row">
            <button
              className="bordered"
              onClick={() => create(s.name + " snapshot", s.c)}
            >
              Restore copy
            </button>
            <button disabled={!!validate(c)} onClick={() => compare(s.c)}>
              Compare with current
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
