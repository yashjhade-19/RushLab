import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  Printer,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CloudCheck,
  Folder,
  GripVertical,
  Play,
  X,
  Boxes,
  FlaskConical,
  Trophy,
  Pause,
  Square,
  RotateCcw,
} from "lucide-react";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { Canvas } from "./Canvas";
import { Settings } from "./Settings";
import { Results, Table, type Run } from "./Results";
import { meta } from "./art";
import { simulate, validate, type Config, type Block } from "./engine";
import { initial, templates, classes, block, num } from "./model";
import "./style.css";

import { Projects, load } from "./Projects";
import { Guide, Challenges, Experiment, PolicyLab } from "./Learn";
import { tasks, grade } from "./labs";
import "./studio.css";
function start(c: Config): Run {
  return { c, frames: validate(c) ? [] : simulate(c) };
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="inside">
        <p className="printLabel">
          RushLab · Educational simulation · Hypothetical traffic
        </p>
        <h2>
          {title}
          <div className="space" />
          {[
            "Compare runs",
            "Run details",
            "Browse vs buy",
            "Routing experiment",
          ].includes(title) && (
            <button onClick={() => window.print()} title="Print or save as PDF">
              <Printer />
              Print
            </button>
          )}
          <button onClick={close} title="Close">
            <X />
          </button>
        </h2>
        {children}
      </div>
    </dialog>
  );
}
function App() {
  const [w, setW] = useState(load),
    { name, projects } = w,
    c = projects[name];
  const [saved, save] = useState(true);
  const [history, H] = useState<Config[]>([]),
    [future, F] = useState<Config[]>([]);
  const [sel, pick] = useState(""),
    [modal, open] = useState(""),
    [key, rekey] = useState(0);
  const [run, R] = useState(() => start(c)),
    [prev, P] = useState<Run>(),
    [step, S] = useState(0);
  const [paused, pause] = useState(false),
    [speed, speedTo] = useState(5);
  const running = step > 0;
  function seek(i: number) {
    S(i);
    pause(true);
  }

  const dirty = JSON.stringify(run.c) !== JSON.stringify(c);
  const problem = validate(c);
  const visible = running ? { ...run, frames: run.frames.slice(0, step) } : run;
  const n = c.nodes.find((n) => n.id === sel);
  useEffect(() => {
    try {
      localStorage.setItem("rushlab.v2", JSON.stringify(w));
      save(true);
    } catch {
      save(false);
    }
  }, [w]);
  useEffect(() => {
    if (!running || paused || modal) return;
    const t = setInterval(
      () => S((s) => (s >= run.frames.length ? 0 : s + 1)),
      1000 / speed,
    );
    return () => clearInterval(t);
  }, [running, run, paused, speed, modal]);
  function set(next: Config) {
    S(0);
    setW({ name, projects: { ...projects, [name]: next } });
  }
  function change(next: Config) {
    H([...history.slice(-59), c]);
    F([]);
    set(next);
  }
  function switchTo(next: string, config = projects[next], remove?: string) {
    if (next === name && config === c) {
      open("");
      return;
    }
    const updated = { ...projects, [next]: config };
    if (remove) delete updated[remove];
    setW({ name: next, projects: updated });
    H([]);
    F([]);
    pick("");
    open("");
    rekey(key + 1);
    S(0);
    P(undefined);
    R(start(config));
  }
  function add(kind: Block["kind"]) {
    const id = Math.random().toString(36).slice(2);
    const slot = Array.from({ length: 18 }, (_, i) => [
      90 + 150 * (i % 6),
      112 + 150 * Math.floor(i / 6),
    ]).find(([x, y]) =>
      c.nodes.every((b) => Math.hypot(b.x - x, b.y - y) > 125),
    );
    const [x, y] = slot || [470, 260];
    change({ ...c, nodes: [...c.nodes, block(id, kind, x, y)] });
    pick(id);
  }
  function play() {
    if (running) {
      S(0);
      return;
    }
    if (problem) {
      open("Check your architecture");
      return;
    }
    if (run.frames.length) P(run);
    R(start(c));
    pause(false);
    S(1);
    pick("");
  }
  const task = tasks.find((t) => t.name === name);
  const last = run.frames.at(-1);
  const passed =
    task && last && !running && !dirty && grade(task, c, last).passed;
  const now = visible.frames.at(-1);
  return (
    <>
      <header>
        <div className="brand">
          <svg viewBox="0 0 38 32">
            <path
              fill="currentColor"
              d="M0 28L12 4h7L7 28zm11 0L23 4h7L18 28zm11 0 8-16h7l-8 16z"
            />
          </svg>
          RushLab
        </div>
        <i />
        <button className="project" onClick={() => open("Workspaces")}>
          <Folder />
          <span>{name}</span>
          <ChevronDown />
        </button>
        <div className="space" />
        <span className="saved">
          <CloudCheck />
          {saved ? "Saved locally" : "Session only"}
        </span>
        <i />
        <button
          className="guide"
          aria-label="Guide"
          onClick={() => open("Quick guide")}
        >
          <BookOpen />
          <span>Guide</span>
        </button>
        <button className="primary" onClick={play}>
          {running ? (
            <Square fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
          {running ? "Finish run" : "Run simulation"}
        </button>
      </header>
      <main>
        <aside className="library">
          <h3>
            <Boxes />
            Components
          </h3>
          <p>Drag onto the canvas</p>
          <div className="palette">
            {classes.map((kind) => {
              const { icon: Icon, title, color } = meta[kind];
              return (
                <button
                  key={kind}
                  disabled={c.nodes.length >= 64}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("application/rush", kind)
                  }
                  onClick={() => add(kind)}
                >
                  <span style={{ color, background: color + "19" }}>
                    <Icon />
                  </span>
                  {title}
                  <div className="space" />
                  <GripVertical />
                </button>
              );
            })}
          </div>
          <hr />
          <div className="learning">
            <div className="eyebrow">Practice</div>
            <button onClick={() => open("Browse vs buy")}>
              <FlaskConical />
              Browse vs buy
              <div className="space" />
              <ChevronRight />
            </button>
            <button onClick={() => open("Challenges")}>
              <Trophy />
              Challenges
              <div className="space" />
              <ChevronRight />
            </button>
          </div>
        </aside>
        <div className="surface">
          <Canvas
            key={key}
            c={c}
            change={change}
            pick={pick}
            sel={sel}
            frames={dirty ? [] : visible.frames}
            paused={paused}
            running={running}
            undo={
              history.length
                ? () => {
                    F([...future, c]);
                    set(history.at(-1)!);
                    H(history.slice(0, -1));
                  }
                : undefined
            }
            redo={
              future.length
                ? () => {
                    H([...history, c]);
                    set(future.at(-1)!);
                    F(future.slice(0, -1));
                  }
                : undefined
            }
          />
          {task && (
            <button className="mission" onClick={() => open("Challenges")}>
              <Trophy />
              {passed ? "Challenge passed" : "View targets"}
            </button>
          )}
          {now && !dirty && (
            <div className="replay floating">
              <button
                title={
                  running && !paused ? "Pause" : running ? "Resume" : "Replay"
                }
                onClick={() => {
                  if (!running) {
                    S(1);
                    pause(false);
                  } else pause(!paused);
                }}
              >
                {running && !paused ? (
                  <Pause />
                ) : running ? (
                  <Play />
                ) : (
                  <RotateCcw />
                )}
              </button>
              <span className="mono">{now.second}s</span>
              <input
                type="range"
                min="1"
                max={c.duration}
                value={now.second}
                aria-label="Replay second"
                onChange={(e) => seek(+e.target.value)}
              />
              <button
                title="Playback speed"
                onClick={() => speedTo(speed === 5 ? 10 : speed === 10 ? 1 : 5)}
              >
                {speed}×
              </button>
            </div>
          )}
        </div>
        <Settings
          c={c}
          benchmark={() => open("Routing experiment")}
          edit={(v) => change({ ...c, ...v })}
          n={n}
          close={() => pick("")}
        />
      </main>
      <Results
        run={visible}
        paused={paused}
        inspect={dirty || running ? undefined : seek}
        running={running}
        dirty={dirty && !!last}
        open={open}
        compare={!!prev}
      />
      {modal && (
        <Modal title={modal} close={() => open("")}>
          {modal === "Workspaces" && (
            <Projects
              w={w}
              switchTo={switchTo}
              restore={() => {
                change(templates[name]);
                pick("");
                open("");
                rekey(key + 1);
              }}
            />
          )}
          {modal === "Check your architecture" && (
            <>
              <p>{problem}</p>
              <p>
                Use Connect in the toolbar. Follow Users → Load balancer
                (optional) → API server → cache or queue (optional) → Database.
              </p>
            </>
          )}
          {modal === "Run details" && (
            <Table runs={[run]} names={["Last run"]} />
          )}
          {modal === "Compare runs" && prev && (
            <Table runs={[prev, run]} names={["Previous", "Latest"]} />
          )}
          {modal === "Browse vs buy" && <Experiment />}
          {modal === "Challenges" && (
            <Challenges
              name={name}
              c={c}
              go={switchTo}
              last={dirty || running ? undefined : last}
            />
          )}
          {modal === "Routing experiment" &&
            n &&
            (problem ? (
              <p>{problem}</p>
            ) : (
              <PolicyLab
                c={c}
                id={n.id}
                apply={(next) => {
                  change(next);
                  open("");
                  pick("");
                }}
              />
            ))}
          {modal === "Quick guide" && <Guide />}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
