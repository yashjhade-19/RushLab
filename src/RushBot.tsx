import { useEffect, useRef, useState } from "react";
import { Bot, Send, X } from "lucide-react";
import { classes, diagnosis, peak, num, templates } from "./model";
import { meta } from "./art";
import { validate, simulate, type Config, type Block } from "./engine";

type Action =
  | "tour"
  | "compare"
  | "Generate"
  | "Learn"
  | "Costs"
  | "Studio"
  | "Planner"
  | "Interview"
  | "Share";
type Answer = { text: string; label?: string; action?: Action; next?: Config };
type Props = {
  c: Config;
  name: string;
  n?: Block;
  go: (s: string) => void;
  create: (name: string, c: Config) => void;
  apply: (c: Config) => void;
  share: () => void;
};
export function answer(q: string, c: Config, n?: Block): Answer {
  const s = q.trim().toLowerCase();
  if (/start|begin|tour|new here|first|use rush|guide/.test(s))
    return {
      text: "Start with Flash sale. Users arrive in a burst. Follow the arrows to see which service turns red. Run the simulation, then ask me to analyze it.",
      label: "Try a guided example",
      action: "tour",
    };
  if (
    /analy|bottleneck|improve|fix|optimi|slow|problem|reject|failing|wrong|diagnos/.test(
      s,
    )
  ) {
    const error = validate(c);
    if (error)
      return {
        text:
          error +
          " Use Connect, then click a source and its destination. A minimal route is Users → API server → Database.",
        action: "Studio",
        label: "Open editor",
      };
    const frames = simulate(c),
      last = frames.at(-1)!;
    const node = c.nodes
      .filter((x) => x.kind !== "users")
      .sort(
        (a, b) =>
          last.rejected[b.id] - last.rejected[a.id] ||
          peak(frames, b.id) - peak(frames, a.id),
      )[0];
    const intro =
      num(last.completed) +
      " completed · " +
      num(last.failed) +
      " rejected. " +
      diagnosis(c, frames);
    if (
      last.lost ||
      node.outage ||
      node.kind === "limiter" ||
      node.kind === "breaker" ||
      node.capacity >= 100000
    )
      return { text: intro, label: "Inspect design", action: "Studio" };
    const capacity = Math.min(100000, Math.ceil(node.capacity * 1.5));
    const next = {
      ...c,
      nodes: c.nodes.map((x) => (x === node ? { ...x, capacity } : x)),
    };
    const trial = simulate(next).at(-1)!;
    return {
      text:
        intro +
        " I tried " +
        num(capacity) +
        " req/s on " +
        node.name +
        ". Rejections went from " +
        num(last.failed) +
        " to " +
        num(trial.failed) +
        ". P95 went from " +
        (last.completed ? last.p95 + " ms" : "unavailable") +
        " to " +
        (trial.completed ? trial.p95 + " ms" : "unavailable") +
        ".",
      next,
      label: "Apply trial and compare",
      action: "compare",
    };
  }
  if (/cost|price|budget|spend/.test(s))
    return {
      text: "Adjust the hourly price of each service and your monthly budget. Scaling pools use the average number of running instances.",
      label: "Estimate costs",
      action: "Costs",
    };
  if (/generat|make|build|design a|create/.test(s))
    return {
      text: "Describe an app and peak requests per second. Then choose one server, a balanced pair or a scaling pool for supported workloads.",
      label: "Generate a design",
      action: "Generate",
    };
  if (/share|export|save|png|pdf/.test(s))
    return {
      text: "Share an editable link, download JSON for another browser, or use a diagram and a PDF report in your presentation.",
      label: "Share design",
      action: "Share",
    };
  if (/interview|test me|practi/.test(s))
    return {
      text: "Choose a brief, edit the starter design and submit for a score. You have five minutes.",
      label: "Try an interview",
      action: "Interview",
    };
  if (/p95|latency|percentile/.test(s))
    return {
      text: "P95 is how long 95% of completed requests took or less. If it is 80 ms, about 1 in 20 took longer. Check rejections too, since failed requests are excluded.",
    };
  if (/scal/.test(s))
    return {
      text: "Select an API server and enable automatic scaling. A busy pool adds an instance after the delay. Use the Auto scaling template and watch the instance count during a spike.",
      action: "Studio",
      label: "Open editor",
    };
  if (
    /capacity|users|traffic|rps|throughput|load/.test(s) &&
    !s.includes("balanc")
  )
    return {
      text: "10,000 active users making 12 requests each minute produce 2,000 requests per second. Allow for growth and sudden spikes, then test that forecast.",
      label: "Try the planner",
      action: "Planner",
    };
  if (/outage|fail|packet|network/.test(s))
    return {
      text: "Select a component and schedule an outage. To model poor connectivity, deselect it and enable Network fault in Traffic settings. Compare the new losses and P95 with a healthy run.",
      label: "Open editor",
      action: "Studio",
    };
  const kind = /select|this node|this component/.test(s)
    ? n?.kind
    : (classes.find(
        (k) => s.includes(meta[k].title.toLowerCase()) || s === k,
      ) ??
      (/server/.test(s)
        ? "server"
        : /queue/.test(s)
          ? "queue"
          : /cache/.test(s)
            ? "cache"
            : undefined));
  if (kind)
    return {
      text: meta[kind].title + " · " + meta[kind].help,
      label: "Explore examples",
      action: "Learn",
    };
  return {
    text: "I can explain a component, analyze the current design or help you find a tool. Try “How do I start?”, “What is a cache?” or “Analyze my design”.",
  };
}
type Message = Answer & { mine?: boolean; base?: Config };
export function RushBot({ name, n, c, apply, create, go, share }: Props) {
  const [visible, toggle] = useState(false),
    [q, type] = useState(""),
    [messages, write] = useState<Message[]>([]);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [visible, messages]);
  function ask(s: string) {
    if (!s.trim()) return;
    write((ms) => [
      ...ms.slice(-20),
      { text: s, mine: true },
      { ...answer(s, c, n), base: c },
    ]);
    type("");
  }
  function act(m: Message) {
    if (m.action === "tour") {
      create("Guided flash sale", templates["Flash sale"]);
      write((ms) => [
        ...ms,
        {
          text: "1. Run the simulation and check Rejected. 2. After the run, select Database and change capacity to 1,200 req/s. 3. Run again and click Compare. Can you explain why the graph changed?",
        },
      ]);
      return;
    }
    if (m.action === "compare" && m.next) {
      if (c !== m.base) {
        ask("Analyze my design");
        return;
      }
      apply(m.next);
    } else if (m.action === "Share") share();
    else if (m.action) go(m.action);
    toggle(false);
  }
  if (!visible)
    return (
      <button
        className="botLaunch"
        aria-label="Open RushBot"
        title="RushBot"
        onClick={() => toggle(true)}
      >
        <Bot />
      </button>
    );
  return (
    <section className="bot" aria-label="RushBot">
      <div className="row botTitle">
        <Bot />
        <b>RushBot</b>
        <small>Local guide</small>
        <div className="space" />
        <button title="Close RushBot" onClick={() => toggle(false)}>
          <X />
        </button>
      </div>
      <div className="conversation" ref={log} role="log">
        <div className="bubble">
          I can explain the canvas or test a change to your design. I use
          built-in rules and the local simulator.
        </div>
        {messages.map((m, i) => (
          <div className={m.mine ? "bubble mine" : "bubble"} key={i}>
            {m.text}
            {m.action && (
              <button className="choice" onClick={() => act(m)}>
                {m.action === "compare" && c !== m.base
                  ? "Recheck current design"
                  : m.label}
              </button>
            )}
          </div>
        ))}
      </div>
      <small className="context">
        Working on {name}
        {n ? " · " + n.name : ""}
      </small>
      <div className="prompts">
        {[
          "How do I start?",
          "Analyze my design",
          n ? "Explain selected node" : "What is P95?",
        ].map((s) => (
          <button key={s} onClick={() => ask(s)}>
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="row"
      >
        <input
          type="text"
          value={q}
          maxLength={450}
          onChange={(e) => type(e.target.value)}
          aria-label="Ask RushBot"
          placeholder="Ask about your design…"
        />
        <button type="submit" aria-label="Send" className="primary">
          <Send />
        </button>
      </form>
    </section>
  );
}
