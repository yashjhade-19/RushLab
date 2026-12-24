import { Access, AccountPanel } from "./Access";
import { signedIn, useSyncStatus } from "./storage";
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

import { Projects, load, workspaceKey } from "./Projects";
import { Guide, Challenges, Experiment, PolicyLab } from "./Learn";
import { tasks, grade } from "./labs";
import "./studio.css";
import { Side, Welcome, Profiles, fromHash, readLocal, keep } from "./Shell";
import { Planner } from "./Planner";
import { RushBot } from "./RushBot";
import { Share, SharedCopy, remember, HistoryList } from "./Share";
import {
  Countdown,
  Academy,
  Interview,
  submit,
  briefs,
  Brief,
  type Session,
} from "./Academy";
import { UserRound } from "lucide-react";
import "./v3.css";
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
function App({
  profile,
  choose,
}: {
  profile: string;
  choose: (s: string) => void;
}) {
  const [page, view] = useState(fromHash);
  const [incoming, receive] = useState(location.hash);
  const [filter, search] = useState("");
  const [session, exam] = useState<Session>();
  const [score, mark] = useState<ReturnType<typeof submit>>();
  const [w, setW] = useState(() => load(profile)),
    { name, projects } = w,
    c = projects[name];
  const [saved, save] = useState(true);
  const sync = useSyncStatus();
  const [history, H] = useState<Config[]>([]),
    [future, F] = useState<Config[]>([]);
  const [sel, pick] = useState(""),
    [modal, open] = useState(
      incoming.startsWith("#design=") ? "Shared design" : "",
    ),
    [key, rekey] = useState(0);
  const [run, R] = useState(() => start(c)),
    [prev, P] = useState<Run>(),
    [step, S] = useState(0);
  const [paused, pause] = useState(false),
    [speed, speedTo] = useState(5);
  const running = step > 0;
  function go(p: string) {
    view(p);
    if (p !== "Studio") exam(undefined);
    if (location.hash !== "#" + p) location.hash = p;
    open("");
    window.scrollTo(0, 0);
  }
  function close() {
    open("");
    if (location.hash.startsWith("#design=")) go(page);
  }
  useEffect(() => {
    function follow() {
      if (location.hash.startsWith("#design=")) {
        receive(location.hash);
        open("Shared design");
        return;
      }
      view(fromHash());
      if (fromHash() !== "Studio") exam(undefined);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  function create(title: string, config: Config) {
    const titleBase = title.slice(0, 36);
    let next = titleBase,
      i = 2;
    while (next in projects) next = titleBase + " " + i++;
    switchTo(next, config);
    return next;
  }
  function finish() {
    if (!session || session.name !== name) return;
    mark(submit(profile, session.index, c));
    exam(undefined);
    S(0);
    go("Interview");
  }
  function compare(other: Config, next: Config) {
    P(start(other));
    R(start(next));
    S(0);
    open("Compare runs");
  }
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
      save(keep(workspaceKey(profile), w));
    } catch {
      save(false);
    }
  }, [w, profile]);
  useEffect(() => {
    if (!running || paused || modal || page !== "Studio") return;
    const t = setInterval(
      () => S((s) => (s >= run.frames.length ? 0 : s + 1)),
      1000 / speed,
    );
    return () => clearInterval(t);
  }, [running, run, paused, speed, modal, page]);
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
    go("Studio");
    search("");
    if (next !== name) exam(undefined);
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
    const next = start(c);
    R(next);
    if (!remember(profile, name, c, next.frames.at(-1)!)) save(false);
    pause(false);
    S(1);
    pick("");
  }
  const task = tasks.find((t) => t.name === name);
  const last = run.frames.at(-1);
  const passed =
    task && last && !running && !dirty && grade(task, c, last).passed;
  const now = visible.frames.at(-1);
  const nav = { go, open, profile, page };
  const studio = page === "Studio";
  return (
    <>
      <div className="shell">
        <Side {...nav} />
        <div className={studio ? "studio" : "dashboard"}>
          <header>
            <button
              className="brand"
              onClick={() => go("Home")}
              aria-label="RushLab home"
            >
              <svg viewBox="0 0 38 32">
                <path
                  fill="currentColor"
                  d="M0 28L12 4h7L7 28zm11 0L23 4h7L18 28zm11 0 8-16h7l-8 16z"
                />
              </svg>
              RushLab
            </button>
            {studio ? (
              <>
                <i />
                <button className="project" onClick={() => open("Workspaces")}>
                  <Folder />
                  <span>{name}</span>
                  <ChevronDown />
                </button>
                <div className="space" />
                <span className="saved">
                  <CloudCheck />
                  {saved ? sync : "Session only"}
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
              </>
            ) : (
              <>
                <div className="space" />
                {page !== "Home" && (
                  <button
                    className="project"
                    onClick={() => open("Workspaces")}
                  >
                    <Folder />
                    <span>{name}</span>
                    <ChevronDown />
                  </button>
                )}
                <button onClick={() => open("Profiles")} className="profile">
                  <UserRound />
                  {profile}
                </button>
              </>
            )}
          </header>
          {studio ? (
            <>
              <main>
                <aside className="library">
                  <h3>
                    <Boxes />
                    Components
                  </h3>
                  <p>Drag onto the canvas</p>
                  <input
                    type="search"
                    aria-label="Find components"
                    value={filter}
                    placeholder="Find components"
                    onChange={(e) => search(e.target.value)}
                  />
                  <div className="palette">
                    {classes
                      .filter((k) =>
                        meta[k].title
                          .toLowerCase()
                          .includes(filter.trim().toLowerCase()),
                      )
                      .map((kind) => {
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
                    <button
                      className="mission"
                      onClick={() => open("Challenges")}
                    >
                      <Trophy />
                      {passed ? "Challenge passed" : "View targets"}
                    </button>
                  )}
                  {now && !dirty && (
                    <div className="replay floating">
                      <button
                        title={
                          running && !paused
                            ? "Pause"
                            : running
                              ? "Resume"
                              : "Replay"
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
                        onClick={() =>
                          speedTo(speed === 5 ? 10 : speed === 10 ? 1 : 5)
                        }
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
            </>
          ) : (
            <div key={page} className="page">
              {["Home", "Projects"].includes(page) && (
                <Welcome {...nav} {...w} create={create} visit={switchTo} />
              )}
              {["Planner", "Costs", "Generate"].includes(page) && (
                <Planner {...nav} name={name} c={c} create={create} />
              )}
              {page === "Learn" && <Academy create={create} open={open} />}
              {page === "Interview" && (
                <Interview
                  profile={profile}
                  score={score}
                  begin={(index) => {
                    const brief = briefs[index];
                    const next = create(
                      "Interview · " + brief.title,
                      templates[brief.base],
                    );
                    exam({ name: next, index, end: Date.now() + 300000 });
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>
      {session && (
        <Countdown
          session={session}
          finish={finish}
          show={() => open("Interview brief")}
        />
      )}
      {signedIn() && sync !== "Synced" && sync !== "Saving…" && (
        <button className="syncAlert" onClick={() => open("Profiles")}>
          {sync} · Check account
        </button>
      )}
      <RushBot
        dialog={open}
        page={page}
        name={name}
        c={c}
        n={studio ? n : undefined}
        go={go}
        create={create}
        share={() => open("Share design")}
        apply={(next) => {
          go("Studio");
          change(next);
          compare(c, next);
        }}
      />
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Interview brief" && session && (
            <Brief index={session.index} />
          )}
          {modal === "Profiles" && <AccountPanel name={profile} />}
          {modal === "Profiles" && !signedIn() && (
            <Profiles
              profile={profile}
              choose={(p) => {
                close();
                choose(p);
              }}
            />
          )}
          {modal === "Shared design" && (
            <SharedCopy hash={incoming} create={create} close={close} />
          )}
          {modal === "Run history" && (
            <HistoryList
              profile={profile}
              c={c}
              create={create}
              compare={(other) => compare(other, c)}
            />
          )}
          {modal === "Share design" && (
            <Share
              c={c}
              name={name}
              report={() => {
                S(0);
                R(start(c));
                open("Run details");
              }}
            />
          )}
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
function Root() {
  const [profile, pick] = useState(() => readLocal("rushlab.profile", "Guest"));
  return (
    <Access>
      {(account) => (
        <App
          key={account?.name ?? profile}
          profile={account?.name ?? profile}
          choose={(p) => {
            keep("rushlab.profile", p);
            pick(p);
          }}
        />
      )}
    </Access>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
