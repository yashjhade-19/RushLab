import { useState } from "react";
import {
  House,
  Workflow,
  WandSparkles,
  ChartNoAxesCombined,
  Wallet,
  GraduationCap,
  BookOpen,
  Share2,
  UserRound,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Layers,
  FolderOpen,
  History,
  Play,
} from "lucide-react";
import { Art } from "./art";
import { templates, num } from "./model";
import { simulate, type Config } from "./engine";
import type { Workspace } from "./Projects";

const pages = {
  Home: House,
  Projects: Layers,
  Studio: Workflow,
  Generate: WandSparkles,
  Planner: ChartNoAxesCombined,
  Costs: Wallet,
  Learn: BookOpen,
  Interview: GraduationCap,
};
export const fromHash = () =>
  Object.hasOwn(pages, location.hash.slice(1))
    ? location.hash.slice(1)
    : "Home";
type NavProps = {
  go: (s: string) => void;
  open: (s: string) => void;
  profile: string;
  page: string;
};
export function Side({ page, go, open, profile }: NavProps) {
  return (
    <nav className="rail" aria-label="Sections">
      {Object.entries(pages).map(([k, I]) => (
        <button
          key={k}
          title={k}
          aria-current={page === k ? "page" : undefined}
          onClick={() => go(k)}
        >
          <I />
          {k}
        </button>
      ))}
      <button title="History" onClick={() => open("Run history")}>
        <History />
        History
      </button>
      <button title="Share" onClick={() => open("Share design")}>
        <Share2 />
        Share
      </button>
      <button title={"Profile · " + profile} onClick={() => open("Profiles")}>
        <UserRound />
        Profile
      </button>
    </nav>
  );
}
export function readLocal<T>(key: string, otherwise: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? otherwise;
  } catch {
    return otherwise;
  }
}
export function keep(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
export function Profiles({
  profile,
  choose,
}: {
  profile: string;
  choose: (s: string) => void;
}) {
  const list = readLocal("rushlab.people", ["Guest"]);
  const [value, set] = useState("");
  const next = value.trim();
  return (
    <>
      <p>
        Choose a local profile for your workspaces, run history and practice
        scores. Anyone using this browser can switch profiles. Export important
        work before clearing browser data.
      </p>
      <div className="worklist">
        {list.map((p) => (
          <button
            className={"choice " + (p === profile ? "current" : "")}
            key={p}
            onClick={() => choose(p)}
          >
            <UserRound />
            {p}
            <span className="space" />
            {p === profile ? "Active" : "Open"}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (next && !list.includes(next)) {
            keep("rushlab.people", [...list, next]);
            choose(next);
          }
        }}
      >
        <input
          type="text"
          maxLength={24}
          placeholder="New profile name"
          aria-label="Profile name"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={!next || list.includes(next)} className="primary">
          <Plus />
          Create
        </button>
      </form>
    </>
  );
}

const samples = ["Flash sale", "Auto scaling", "Network lag"];
const previewResults = new Map<string, ReturnType<typeof simulate>[number]>();
function Diagram() {
  const [index, set] = useState(0);
  const title = samples[index],
    c = templates[title];
  if (!previewResults.has(title))
    previewResults.set(title, simulate(c).at(-1)!);
  const result = previewResults.get(title)!;
  const px = (id: string) => c.nodes.find((n) => n.id === id)!.x;
  const py = (id: string) => c.nodes.find((n) => n.id === id)!.y;
  return (
    <div className="heroDemo">
      <div className="row">
        <span className="pulse" />
        <span className="micro">Simulation preview</span>
        <span className="space" />
        <span className="mono">{c.duration}s</span>
      </div>
      <svg
        className="heroGraph"
        viewBox="0 0 940 492"
        role="img"
        aria-label={samples[index] + " request path"}
      >
        {c.edges.map(([a, b]) => {
          const mid = (px(a) + px(b)) / 2;
          const d =
            "M " +
            px(a) +
            " " +
            py(a) +
            " C " +
            mid +
            " " +
            py(a) +
            " " +
            mid +
            " " +
            py(b) +
            " " +
            px(b) +
            " " +
            py(b);
          return (
            <g key={a + b} fill="none" strokeLinecap="round">
              <path d={d} stroke="#2e5353" strokeWidth="4" />
              <path
                d={d}
                stroke="#68f5cb"
                strokeWidth="5"
                strokeDasharray="11 95"
                className="flow"
              />
            </g>
          );
        })}
        {c.nodes.map((n) => (
          <g key={n.id}>
            <circle
              cx={n.x}
              cy={n.y}
              r={71}
              fill="#132128"
              stroke="#335157"
              strokeWidth="2"
            />
            <svg x={n.x - 61} y={n.y - 61} width={122} height={122}>
              <Art kind={n.kind} />
            </svg>
            <text
              fill="#dfe9f4"
              textAnchor="middle"
              x={n.x}
              y={n.y + 101}
              fontSize={22}
              fontWeight="550"
            >
              {n.name}
            </text>
          </g>
        ))}
      </svg>
      <div className="previewStats">
        {[
          [num(c.rate), "Peak req/s"],
          [num(result.p95) + " ms", "P95 latency"],
          [result.errors + "%", "Rejected"],
        ].map(([v, k]) => (
          <div key={k}>
            <strong>{v}</strong>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <div className="tabs">
        {samples.map((k, i) => (
          <button key={k} onClick={() => set(i)} aria-pressed={i === index}>
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

type WelcomeProps = NavProps &
  Workspace & {
    create: (s: string, c: Config) => void;
    visit: (s: string) => void;
  };
export function Welcome({
  page,
  go,
  open,
  name,
  projects,
  visit,
  create,
}: WelcomeProps) {
  const home = page === "Home";
  const [filter, set] = useState("");
  return (
    <>
      {home ? (
        <div className="hero">
          <div>
            <div className="micro">System design simulator</div>
            <h1>
              Design a system.
              <br />
              <em>See it run.</em>
            </h1>
            <p>
              Build a backend on a canvas. Send simulated traffic through it,
              find the bottleneck and see what changes when a server fails.
            </p>
            <div className="row actions">
              <button className="primary" onClick={() => go("Studio")}>
                <Play fill="currentColor" />
                Open studio
              </button>
              <button className="bordered" onClick={() => go("Generate")}>
                <WandSparkles />
                Generate design
              </button>
            </div>
            <p className="note">Continue with {name} · Saved in this browser</p>
          </div>
          <Diagram />
        </div>
      ) : (
        <>
          <h1>Your projects</h1>
          <p>
            Pick up a saved design or start a new one. Each template has an
            editable workspace. Open a fresh copy from the template gallery
            below.
          </p>
          <div className="row actions">
            <button
              className="primary"
              onClick={() => create("New system", templates["Blank canvas"])}
            >
              <Plus />
              New project
            </button>
            <button className="bordered" onClick={() => open("Workspaces")}>
              <FolderOpen />
              Manage or import
            </button>
            <input
              type="search"
              aria-label="Search projects"
              placeholder="Search projects"
              value={filter}
              onChange={(e) => set(e.target.value)}
            />
          </div>
          <div className="projectsList">
            {Object.keys(projects)
              .sort((a, b) => (a === name ? -1 : b === name ? 1 : 0))
              .filter((k) => k.toLowerCase().includes(filter.toLowerCase()))
              .map((k) => (
                <button
                  key={k}
                  className={"choice " + (k === name ? "current" : "")}
                  onClick={() => visit(k)}
                >
                  <Workflow />
                  {k}
                  <div className="space" />
                  <small>{projects[k].nodes.length} nodes</small>
                  <ArrowUpRight />
                </button>
              ))}
          </div>
        </>
      )}
      {home && (
        <div className="quick">
          {[
            [
              "Planner",
              "Plan capacity",
              "Turn active users into peak requests and test the design.",
            ],
            [
              "Learn",
              "Learn the basics",
              "Explore each component with a working example.",
            ],
            [
              "Interview",
              "Practice interviews",
              "Solve a timed design problem and review your score.",
            ],
          ].map(([target, label, desc]) => {
            const Icon = pages[target as keyof typeof pages];
            return (
              <button key={target} onClick={() => go(target)}>
                <Icon />
                <span>
                  <b>{label}</b>
                  <small>{desc}</small>
                </span>
                <ArrowUpRight />
              </button>
            );
          })}
        </div>
      )}
      <div className="sectionTitle">
        <h2>Template gallery</h2>
        <button onClick={() => create("New system", templates["Blank canvas"])}>
          Blank canvas <ArrowRight />
        </button>
      </div>
      <div className="gallery">
        {Object.entries(templates)
          .filter(([, c]) => c.nodes.length)
          .map(([key, c], i) => (
            <button key={key} onClick={() => create(key, c)}>
              <div className="row">
                <span className="micro">{String(i + 1).padStart(2, "0")}</span>
                <div className="space" />
                <ArrowUpRight />
              </div>
              <b>{key}</b>
              <small>
                {c.nodes.length} nodes · {num(c.rate)} req/s · {c.pattern}
              </small>
            </button>
          ))}
      </div>
    </>
  );
}
