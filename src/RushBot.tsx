import { useEffect, useRef, useState } from "react";
import { Bot, Send, X } from "lucide-react";
import { diagnosis, peak, num, templates } from "./model";

import { validate, simulate, type Config, type Block } from "./engine";

import { guidance, type Answer } from "./guidance";
import { useLauncher } from "./useLauncher";
import { RotateCcw } from "lucide-react";
type Props = {
  c: Config;
  name: string;
  n?: Block;
  go: (s: string) => void;
  create: (name: string, c: Config) => void;
  apply: (c: Config) => void;
  share: () => void;
  page: string;
  dialog: (s: string) => void;
};
export function answer(
  q: string,
  c: Config,
  n?: Block,
  page = "Studio",
): Answer {
  const s = q.trim().toLowerCase();
  const advice = guidance(s, c, n, page);
  if (advice) return advice;
  if (/start|begin|tour|new here|first|use rush|guide/.test(s))
    return {
      text: "Start with Flash sale. Users arrive in a burst. Follow the arrows to see which service turns red. Run the simulation, then ask me to analyze it.",
      label: "Try a guided example",
      action: "tour",
    };
  if (
    /analy|bottleneck|improve|fix|optimi|slow|problem|reject|failing|wrong|diagnos|drop|overload|errors|lost|failures|losses/.test(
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
      focus: node.id,
      label: "Apply trial and compare",
      action: "compare",
    };
  }
  if (/rps|req\/s|traffic|requests per second|capacity/.test(s))
    return {
      text:
        "This design peaks at " +
        num(c.rate) +
        " requests per second for a " +
        c.duration +
        "-second " +
        c.pattern +
        " workload. For a workload forecast, enter active users and requests per minute in Planner.",
      action: "Planner",
      label: "Try the planner",
    };
  return {
    text:
      "I don’t recognize that question yet. I can help with this " +
      page +
      " screen, your diagram or a simulation. Try “What should I do next?” or select a component and ask “Why is it red?”",
    action: "Quick guide",
    label: "Open guide",
  };
}
type Message = Answer & { mine?: boolean; base?: Config };
export function RushBot({
  name,
  n,
  c,
  apply,
  create,
  go,
  share,
  page,
  dialog,
}: Props) {
  const [visible, toggle] = useState(false),
    [q, type] = useState(""),
    [messages, write] = useState<Message[]>([]);
  const launcher = useLauncher(() => toggle(true));
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [visible, messages]);
  function ask(s: string) {
    if (!s.trim()) return;
    const previous = messages.at(-1);
    const follow =
      previous?.base === c &&
      previous.focus &&
      /\b(it|that|this|instead|double|change|what about)\b/i.test(s)
        ? c.nodes.find((b) => b.id === previous.focus)
        : undefined;
    const reply = answer(s, c, n ?? follow, page);
    write((ms) => [
      ...ms.slice(-20),
      { text: s, mine: true },
      { ...reply, base: c },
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
    else if (
      m.action &&
      [
        "History",
        "Quick guide",
        "Profiles",
        "Challenges",
        "Browse vs buy",
      ].includes(m.action)
    )
      dialog(m.action === "History" ? "Run history" : m.action);
    else if (m.action) go(m.action);
    toggle(false);
  }
  if (!visible)
    return (
      <button
        className="botLaunch"
        aria-label="Open RushBot"
        title="RushBot · Drag to move or use arrow keys. Home resets position."
        {...launcher.props}
      >
        <Bot />
      </button>
    );
  return (
    <section style={launcher.panelStyle} className="bot" aria-label="RushBot">
      <div className="row botTitle">
        <Bot />
        <b>RushBot</b>
        <small>Local guide</small>
        <div className="space" />
        <button title="Reset launcher position" onClick={launcher.reset}>
          <RotateCcw />
        </button>
        <button title="Close RushBot" onClick={() => toggle(false)}>
          <X />
        </button>
      </div>
      <div className="conversation" ref={log} role="log">
        <div className="bubble">
          I can explain {page}, check connections and test changes to your
          design. Ask in your own words. I use local rules and the simulator.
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
          "What should I do next?",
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
