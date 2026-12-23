import { useState } from "react";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { tasks, grade } from "./labs";
import { simulate, type Config, type Frame } from "./engine";
import { initial, templates } from "./model";
import { Table } from "./Results";
export function Challenges({
  name,
  c,
  last,
  go,
}: {
  name: string;
  c: Config;
  last?: Frame;
  go: (k: string, config?: Config) => void;
}) {
  const [index, choose] = useState(
    Math.max(
      0,
      tasks.findIndex((t) => t.name === name),
    ),
  );
  const task = tasks[index],
    active = name === task.name;
  const result = grade(
    task,
    active ? c : templates[task.name],
    active ? last : undefined,
  );
  return (
    <>
      <div className="labgrid">
        {tasks.map((t, i) => (
          <button
            key={t.name}
            className={index === i ? "active" : ""}
            onClick={() => choose(i)}
          >
            0{i + 1} · {t.name}
          </button>
        ))}
      </div>
      <p>{task.story}</p>
      <div className="lesson">
        {active && last && (
          <h3>
            {result.passed ? "Challenge passed" : "Targets met"} ·{" "}
            {result.score}%
          </h3>
        )}
        {result.checks.map(([ok, text]) => (
          <div className="row criterion" key={text}>
            {active && ok ? <CheckCircle2 color="var(--mint)" /> : <Circle />}
            {text}
          </div>
        ))}
      </div>
      <details key={index}>
        <summary>Show a hint</summary>
        <p>{task.hint}</p>
      </details>
      <p>
        {active
          ? last
            ? "Run again after a change to update your score."
            : "Finish a run to score your changes."
          : "Open this workspace to see your score."}
      </p>
      <div className="row">
        <button className="primary" onClick={() => go(task.name)}>
          {active ? "Back to design" : "Open workspace"}
          <ArrowRight />
        </button>
      </div>
    </>
  );
}
export function Experiment() {
  const [runs] = useState(() =>
    [90, 20].map((reads) => {
      const c = {
        ...initial,
        pattern: "steady" as const,
        reads,
        hit: 75,
        rate: 1200,
      };
      return { c, frames: simulate(c) };
    }),
  );
  return (
    <>
      <p>
        Same store, same 1,200 requests per second. What changes when shoppers
        stop browsing and start buying?
      </p>
      <div className="lesson">
        A cache can serve a product description. Every order still needs a
        write. With 75% of reads served from cache, expected database demand
        rises from <b>390 to 1,020 ops/s</b>, above the 800 ops/s limit.
      </div>
      <p>
        Demand ≈ requests × (1 − read share × hit rate). Both simulations use
        the original Flash sale architecture and the same random sequence.
      </p>
      <Table runs={runs} names={["Browse", "Buy"]} />
    </>
  );
}
export function Guide() {
  return (
    <>
      <p>
        RushLab is a practice space for designing the systems behind apps.
        Everything is simulated on this device. No real website receives
        traffic.
      </p>
      <h4>1 · Find the slowest part</h4>
      <p>
        Open Flash sale from the folder menu. Each dot represents traffic. The
        percentages show how busy each component got. Select Database, raise its
        capacity from 800 to 1,200 and choose Run simulation.
      </p>
      <h4>2 · Check the difference</h4>
      <p>
        Open Compare. Throughput is how many requests finish per second. P95 is
        how long it took 95% of completed requests to finish. Check losses too.
        A fast system can still turn people away.
      </p>
      <h4>3 · Replay a failure</h4>
      <p>
        Open Server outage. Move the replay slider to 15 seconds. One machine is
        offline. Watch the other take over, then open Details to see where
        requests were lost.
      </p>
      <h4>4 · Design your own</h4>
      <p>
        Open Workspaces and create a blank design. Click or drag components to
        add them. Select Connect in the toolbar, then click a source and
        destination. Click a wire to remove it. Drag the background to pan.
      </p>
      <div className="lesson">
        Users → optional load balancer → API server → optional cache or message
        queue → database
      </div>
      <p>
        A load balancer shares work across servers. A cache answers repeated
        reads quickly. A queue holds work until consumers can process it. A
        database saves the final result.
      </p>
      <h4>5 · Practice and share</h4>
      <p>
        Select Challenges to try four design problems. Choose Export design in
        Workspaces to move your design to another browser. Print a comparison to
        save a PDF.
      </p>
    </>
  );
}
export function PolicyLab({
  c,
  id,
  apply,
}: {
  c: Config;
  id: string;
  apply: (c: Config) => void;
}) {
  const [trials] = useState(() =>
    (["round", "least", "weighted"] as const).map((policy, i) => {
      const design = {
        ...c,
        nodes: c.nodes.map((n) => (n.id === id ? { ...n, policy } : n)),
      };
      return {
        design,
        policy,
        name: ["Round robin", "Least outstanding", "Weighted"][i],
        last: simulate(design).at(-1)!,
      };
    }),
  );
  const best = [...trials].sort(
    (a, b) =>
      b.last.completed - a.last.completed ||
      a.last.failed - b.last.failed ||
      a.last.p95 - b.last.p95,
  )[0];
  const tie = trials.every(
    ({ last: f }) =>
      f.completed === best.last.completed &&
      f.failed === best.last.failed &&
      f.p95 === best.last.p95,
  );
  return (
    <>
      <p>
        All three runs use the same workload. Only the routing decision at{" "}
        {c.nodes.find((n) => n.id === id)?.name} changes.
      </p>
      <table>
        <thead>
          <tr>
            <th>Policy</th>
            <th>Completed</th>
            <th>Lost</th>
            <th>P95</th>
          </tr>
        </thead>
        <tbody>
          {trials.map((t) => (
            <tr key={t.policy}>
              <td>{t.name}</td>
              <td>{t.last.completed.toLocaleString("en-US")}</td>
              <td>{t.last.failed.toLocaleString("en-US")}</td>
              <td>{t.last.completed ? t.last.p95 + " ms" : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="lesson">
        {tie
          ? "Identical totals and P95. Try Uneven servers to see when routing matters."
          : best.name +
            " ranks first for this traffic. We rank by completed requests, then fewer losses, then lower P95."}
      </div>
      <p>
        Round robin takes turns. Least outstanding checks how many requests each
        server still has to finish. Weighted routing gives faster servers a
        larger share.
      </p>
      {!tie && (
        <button className="primary" onClick={() => apply(best.design)}>
          Use {best.name.toLowerCase()}
        </button>
      )}
    </>
  );
}
