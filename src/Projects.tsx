import { readLocal, signedIn } from "./storage";
import { useRef, useState } from "react";
import {
  Folder,
  ChevronRight,
  Copy,
  Plus,
  Upload,
  Download,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { templates } from "./model";
import { validate, type Config } from "./engine";
export type Workspace = { name: string; projects: Record<string, Config> };
export const workspaceKey = (profile: string) =>
  profile === "Guest" ? "rushlab.v2" : "rushlab.v3." + profile;
export function load(profile = "Guest"): Workspace {
  try {
    const data = readLocal<Workspace | null>(workspaceKey(profile), null);
    if (data?.projects?.[data.name]?.nodes)
      return { name: data.name, projects: { ...templates, ...data.projects } };
  } catch {}
  return { name: "Flash sale", projects: templates };
}
export function readDesign(text: string): Config {
  const data = JSON.parse(text);
  const c: Config = data.c ?? data;
  if (
    !Array.isArray(c.nodes) ||
    !c.nodes.every(
      (n) =>
        n &&
        typeof n.id === "string" &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(n.id) &&
        typeof n.name === "string" &&
        n.name.length <= 30 &&
        Number.isFinite(n.x) &&
        Math.abs(n.x) < 10000 &&
        Number.isFinite(n.y) &&
        Math.abs(n.y) < 10000 &&
        typeof n.kind === "string" &&
        Number.isFinite(n.capacity),
    )
  )
    throw Error("Invalid components");
  if (
    !Array.isArray(c.edges) ||
    !c.edges.every((e) => Array.isArray(e) && e.length === 2)
  )
    throw Error("Invalid routes");
  const problem = validate(c);
  if (problem) throw Error(problem);
  return c;
}
export function exportConfig(c: Config) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ c }, null, 2)], { type: "application/json" }),
  );
  a.download = "rushlab-design.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
type Props = {
  w: Workspace;
  switchTo: (name: string, c?: Config, remove?: string) => void;
  restore: () => void;
};
export function Projects({ w, switchTo, restore }: Props) {
  const [title, rename] = useState(""),
    [error, warn] = useState(""),
    [confirm, ask] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { name, projects } = w,
    c = projects[name];
  const builtin = Object.hasOwn(templates, name);
  function make(config: Config, base: string) {
    let k = title.trim();
    if (!k) {
      k = base;
      let i = 2;
      while (k in projects) k = base.slice(0, 22) + " " + i++;
    }
    if (k in projects) {
      warn("Choose a different workspace name.");
      return;
    }
    switchTo(k, config);
  }
  return (
    <>
      <p>
        Each workspace keeps its own changes{" "}
        {signedIn() ? "in your account" : "in this browser"}. Switching clears
        the run comparison.
      </p>
      <div className="worklist">
        {Object.keys(projects).map((k) => (
          <button
            key={k}
            className={"choice " + (name === k ? "current" : "")}
            onClick={() => switchTo(k)}
          >
            <Folder />
            {k}
            <span className="space" />
            <small>{projects[k].nodes.length} nodes</small>
            <ChevronRight />
          </button>
        ))}
      </div>
      <h4>Save a new workspace</h4>
      <input
        type="text"
        placeholder="Workspace name (optional)"
        aria-label="Workspace name"
        maxLength={26}
        value={title}
        onChange={(e) => rename(e.target.value)}
      />
      <div className="row projectActions">
        <button onClick={() => make(templates["Blank canvas"], "New system")}>
          <Plus />
          Blank
        </button>
        <button onClick={() => make(c, name.slice(0, 20) + " copy")}>
          <Copy />
          Duplicate
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload />
          Import
        </button>
        <input
          hidden
          type="file"
          ref={file}
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 3000000) throw Error();
              const config = readDesign(await f.text());
              make(config, "Imported system");
            } catch {
              warn(
                "Choose a valid RushLab run or complete design JSON under 3 MB.",
              );
            }
          }}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <hr />
      <div className="row projectActions">
        <button
          disabled={!!validate(c)}
          title={validate(c) ?? "Export current design"}
          onClick={() => exportConfig(c)}
        >
          <Download />
          Export design
        </button>
        {builtin ? (
          <button onClick={restore}>
            <RotateCcw />
            Restore template
          </button>
        ) : (
          <button
            onClick={() =>
              confirm
                ? switchTo("Flash sale", projects["Flash sale"], name)
                : ask(true)
            }
          >
            <Trash2 />
            {confirm ? "Confirm deletion" : "Delete workspace"}
          </button>
        )}
      </div>
      {validate(c) && <p>Complete the design to export. {validate(c)}</p>}
    </>
  );
}
