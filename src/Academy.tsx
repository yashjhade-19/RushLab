import { useEffect, useState } from "react";
import { BookOpen, Timer, CheckCircle2, XCircle, Trophy } from "lucide-react";
import { templates, classes, num } from "./model";
import { meta, Art } from "./art";
import { simulate, validate, type Config, type Block } from "./engine";
import { readLocal, keep } from "./Shell";

const questions = [
  [
    "What does 80 ms P95 latency mean?",
    [
      "All requests finish in 80 ms",
      "95% of completed requests finish within 80 ms",
      "The average is 80 ms",
    ],
    1,
    "P95 describes the slow tail of completed requests. Check failures independently.",
  ],
  [
    "Which change helps a short burst of jobs without adding workers?",
    ["A larger queue", "An earlier timeout", "A smaller cache"],
    0,
    "A queue stores the temporary excess. Sustained demand above service capacity still builds a backlog.",
  ],
  [
    "A service receives 1,000 req/s. 80% are reads and half the reads hit cache. How many reach storage?",
    ["400", "500", "600"],
    2,
    "400 reads hit cache. The other 400 reads and 200 writes go to storage.",
  ],
  [
    "What happens while a new server is starting?",
    [
      "Traffic pauses",
      "Existing servers handle the load",
      "The database capacity doubles",
    ],
    1,
    "An autoscaling delay leaves a window where a spike can overload the current pool.",
  ],
  [
    "Two servers handle 500 and 1,500 req/s. How should 1,600 req/s be split to match their capacities?",
    ["400 and 1,200", "800 and 800", "1,100 and 500"],
    0,
    "Weighted balancing assigns one quarter of the traffic to the smaller server.",
  ],
  [
    "Which request should go to the primary in a read replica design?",
    ["A cache hit", "A public image download", "A new order write"],
    2,
    "Replicas serve reads. In this model writes must go to a primary.",
  ],
] as const;
function Quiz() {
  const [i, next] = useState(0),
    [picked, select] = useState(-1),
    [score, mark] = useState(0);
  if (i === questions.length)
    return (
      <>
        <h2>
          Score · {score} / {i}
        </h2>
        <button
          className="primary"
          onClick={() => {
            next(0);
            mark(0);
          }}
        >
          Practice again
        </button>
      </>
    );
  const [question, answers, right, explanation] = questions[i];
  return (
    <>
      <div className="micro">
        Question {i + 1} / {questions.length}
      </div>
      <h2>{question}</h2>
      {answers.map((a, k) => (
        <button
          className={"choice " + (picked >= 0 && k === right ? "current" : "")}
          key={a}
          disabled={picked >= 0}
          onClick={() => {
            select(k);
            if (k === right) mark(score + 1);
          }}
        >
          {a}
        </button>
      ))}
      {picked >= 0 && (
        <>
          <p>
            {picked === right ? "Correct. " : "Try reviewing this concept. "}
            {explanation}
          </p>
          <button
            className="primary"
            onClick={() => {
              next(i + 1);
              select(-1);
            }}
          >
            {i === questions.length - 1 ? "Show score" : "Next question"}
          </button>
        </>
      )}
    </>
  );
}
export function Academy({
  create,
  open,
}: {
  create: (name: string, c: Config) => void;
  open: (s: string) => void;
}) {
  const [kind, choose] = useState<Block["kind"]>("cache");
  const [key, example] = Object.entries(templates).find(([, v]) =>
    v.nodes.some((n) => n.kind === kind),
  )!;
  const info = meta[kind];
  return (
    <>
      <h1>Learning lab</h1>
      <p>Follow a request through the system, then test what you learned.</p>
      <div className="row actions">
        <button className="bordered" onClick={() => open("Quick guide")}>
          <BookOpen />
          Quick guide
        </button>
        <button className="bordered" onClick={() => open("Challenges")}>
          <Trophy />
          Design challenges
        </button>
        <button className="bordered" onClick={() => open("Browse vs buy")}>
          Browse vs buy
        </button>
      </div>
      <div className="two">
        <section className="card">
          <div className="micro">Component explorer</div>
          <label>
            Choose a component
            <select
              value={kind}
              onChange={(e) => choose(e.target.value as Block["kind"])}
            >
              {classes.map((k) => (
                <option key={k} value={k}>
                  {meta[k].title}
                </option>
              ))}
            </select>
          </label>
          <div style={{ width: 110, margin: "auto" }}>
            <Art kind={kind} />
          </div>
          <h2>{info.title}</h2>
          <p>{info.help}</p>
          <p>
            Try {key}. Change one setting on this component, run the simulation
            again and compare the results.
          </p>
          <button
            className="primary"
            onClick={() => create("Lab · " + key, example)}
          >
            Open example
          </button>
        </section>
        <section className="card">
          <Quiz />
        </section>
      </div>
    </>
  );
}

export const briefs = [
  {
    title: "Protect checkout",
    base: "Flash sale",
    rate: 2400,
    p95: 65,
    goal: "Keep a cache and a database. Handle a spike without losing orders.",
    kinds: ["cache", "db"],
    budget: 13500,
  },
  {
    title: "Split the feed",
    base: "Read replicas",
    rate: 2000,
    p95: 55,
    goal: "Keep a primary and a read replica. Increase service capacity to sustain the feed.",
    kinds: ["replica", "db"],
    budget: 5000,
  },
  {
    title: "Deliver media",
    base: "Media delivery",
    rate: 4700,
    p95: 60,
    goal: "Serve the steady workload through a CDN and object storage within the capacity limit.",
    kinds: ["cdn", "storage"],
    budget: 7000,
  },
];
export type Session = { index: number; name: string; end: number };
type Score = {
  title: string;
  date: string;
  points: number;
  checks: [boolean, string][];
  summary: string;
};
export function assess(index: number, c: Config): Score {
  const b = briefs[index],
    base = templates[b.base];
  const problem = validate(c);
  const f = problem ? undefined : simulate(c).at(-1);
  const total = c.nodes.reduce(
    (s, n) => s + (n.kind === "users" ? 0 : n.capacity * (n.scale?.max ?? 1)),
    0,
  );
  const traffic =
    c.rate === b.rate &&
    base.reads === c.reads &&
    base.hit === c.hit &&
    base.pattern === c.pattern &&
    base.duration === c.duration;
  const architecture =
    !problem && b.kinds.every((k) => c.nodes.some((n) => n.kind === k));
  const ready = architecture && traffic;
  const checks: [boolean, string][] = [
    [
      traffic,
      "Use the specified rate and original traffic mix, hit rate, pattern and duration",
    ],
    [
      architecture,
      "Connect a valid design with " +
        b.kinds.map((k) => meta[k as Block["kind"]].title).join(" and "),
    ],
    [
      ready && total <= b.budget,
      "Provision at most " +
        num(b.budget) +
        " req/s in total. Current sum is " +
        num(total),
    ],
    [
      ready && !!f && f.failed === 0 && f.completed >= 0.99 * f.sent,
      "Lose no requests and finish at least 99%",
    ],
    [
      ready && !!f && !!f.completed && f.p95 <= b.p95,
      "Keep P95 within " + b.p95 + " ms",
    ],
  ];
  return {
    title: b.title,
    date: new Date().toLocaleString(),
    points: checks.filter(([ok]) => ok).length * 20,
    checks,
    summary:
      problem ??
      num(f!.completed) +
        " completed · " +
        num(f!.failed) +
        " rejected · " +
        f!.p95 +
        " ms P95",
  };
}
export function submit(profile: string, index: number, config: Config) {
  const key = "rushlab.scores." + profile;
  const score = assess(index, config);
  keep(key, [score, ...readLocal<Score[]>(key, []).slice(0, 9)]);
  return score;
}
function Brief({ index }: { index: number }) {
  const b = briefs[index];
  return (
    <>
      <h2>{b.title}</h2>
      <p>
        {b.goal} Set {num(b.rate)} req/s. Keep the original workload settings,
        finish at least 99% with no losses and stay within {b.p95} ms P95.
      </p>
      <p>
        Maximum total capacity · {num(b.budget)} req/s across all components,
        counting maximum pool sizes.
      </p>
    </>
  );
}
export function Countdown({
  session,
  finish,
  show,
}: {
  session: Session;
  finish: () => void;
  show: () => void;
}) {
  const [now, tick] = useState(Date.now);
  const left = Math.max(0, Math.ceil((session.end - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!left) finish();
  }, [left, finish]);
  return (
    <div className="timed row">
      <Timer />
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      <button onClick={show}>View brief</button>
      <button className="primary" onClick={finish}>
        Submit design
      </button>
    </div>
  );
}
export function Interview({
  profile,
  begin,
  score,
}: {
  profile: string;
  begin: (index: number) => void;
  score?: Score;
}) {
  const history = readLocal<Score[]>("rushlab.scores." + profile, []);
  const latest = score ?? history[0];
  return (
    <>
      <h1>Interview practice</h1>
      <p>
        Choose a five-minute exercise. Each opens a fresh copy in the studio.
        The clock starts immediately. Submit early or wait for automatic
        grading. Leaving the exercise ends the attempt.
      </p>
      {latest && (
        <section className="card">
          <div className="micro">Latest attempt · {latest.date}</div>
          <h2>
            {latest.title} · {latest.points}/100
          </h2>
          <p>{latest.summary}</p>
          {latest.checks.map(([ok, s]) => (
            <p className="row" key={s}>
              {ok ? (
                <CheckCircle2 color="var(--mint)" />
              ) : (
                <XCircle color="#ff936c" />
              )}
              {s}
            </p>
          ))}
        </section>
      )}
      <div className="gallery">
        {briefs.map((b, i) => (
          <section key={b.title} className="card">
            <div className="micro">Brief 0{i + 1}</div>
            <Brief index={i} />
            <button className="primary" onClick={() => begin(i)}>
              <Timer />
              Start interview
            </button>
          </section>
        ))}
      </div>
      {history.length > 1 && (
        <section className="card">
          <h2>Previous scores</h2>
          {history.slice(1).map((s, i) => (
            <p key={i}>
              {s.date} · {s.title} · {s.points}/100
            </p>
          ))}
        </section>
      )}
    </>
  );
}
export { Brief };
