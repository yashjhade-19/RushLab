import { useState, useMemo } from "react";
import {
  generate,
  recipes,
  suggest,
  keys,
  type Recipe,
  sizeForTarget,
  estimate,
  forecast,
  benchmark,
} from "./planning";
import { simulate, validate, type Config } from "./engine";
import { Art } from "./art";
import { num } from "./model";
type Props = {
  c: Config;
  create: (name: string, c: Config) => void;
  name: string;
  page: string;
  profile: string;
  go: (s: string) => void;
};
function NumberBox({
  title,
  value,
  set,
  max,
  min = 1,
}: {
  title: string;
  value: number;
  set: (v: number) => void;
  max: number;
  min?: number;
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        min={min}
        max={max}
        value={value || ""}
        placeholder="0"
        onChange={(e) =>
          set(Math.min(max, Math.max(0, Math.floor(+e.target.value))))
        }
        onBlur={() => set(Math.max(min, value))}
      />
    </label>
  );
}
function Generator({ create }: Props) {
  const [idea, describe] = useState(""),
    [kind, choose] = useState<Recipe>("shop"),
    [layout, arrange] = useState("pair"),
    [rate, set] = useState(1200),
    [pattern, traffic] = useState<Config["pattern"]>("spike");
  const c = useMemo(
    () => generate(kind, layout, Math.max(1, rate), pattern),
    [kind, layout, rate, pattern],
  );
  const result = useMemo(() => simulate(c).at(-1)!, [c]);
  function select(value: Recipe) {
    choose(value);
    if (value === "chat" && layout === "elastic") arrange("pair");
  }
  return (
    <>
      <h1>Architecture generator</h1>
      <p>
        Describe the app you have in mind or select a pattern. Generation uses
        six local design rules. Review the proposed settings before you start.
      </p>
      <div className="two">
        <section className="card">
          <label>
            What are you building?
            <textarea
              value={idea}
              onChange={(e) => {
                const v = e.target.value;
                describe(v);
                select(suggest(v));
                const m = v.match(
                  /([0-9,]+) *(rps|req\/s|requests per second)/i,
                );
                if (m)
                  set(
                    Math.max(
                      1,
                      Math.min(5000, Number(m[1].replace(/,/g, "")) || 1),
                    ),
                  );
              }}
              placeholder="A photo gallery with 1,500 requests per second"
            />
          </label>
          <div className="labgrid">
            {keys.map((k) => (
              <button
                key={k}
                className={k === kind ? "active" : ""}
                onClick={() => select(k)}
              >
                {recipes[k][0]}
              </button>
            ))}
          </div>
          <NumberBox
            title="Peak requests per second"
            value={rate}
            set={set}
            max={5000}
          />
          <label>
            Application layer
            <select value={layout} onChange={(e) => arrange(e.target.value)}>
              <option value="one">One service</option>
              <option value="pair">Two services and a balancer</option>
              {kind !== "chat" && (
                <option value="elastic">Auto scaling pool</option>
              )}
            </select>
          </label>
          <label>
            Traffic pattern
            <select
              value={pattern}
              onChange={(e) => traffic(e.target.value as Config["pattern"])}
            >
              <option value="spike">Spike</option>
              <option value="ramp">Ramp</option>
              <option value="steady">Steady</option>
            </select>
          </label>
        </section>
        <section className="card">
          <div className="micro">Design preview</div>
          <h2>{recipes[kind][0]}</h2>
          <p>{recipes[kind][3]}</p>
          {Array.from(new Set(c.nodes.map((n) => n.x))).map((x) => (
            <div className="genrow" key={x}>
              {c.nodes
                .filter((n) => n.x === x)
                .map((n) => (
                  <div className="row" key={n.id}>
                    <div style={{ width: 35 }}>
                      <Art kind={n.kind} />
                    </div>
                    {n.name}
                  </div>
                ))}
            </div>
          ))}
          <p>
            30-second trial · {num(result.completed)} completed ·{" "}
            {result.errors}% lost · {result.p95} ms P95
          </p>
          <button
            className="primary"
            onClick={() => create(recipes[kind][0], c)}
          >
            Create in studio
          </button>
        </section>
      </div>
    </>
  );
}
function Capacity({ c, name, create, go }: Props) {
  const [users, u] = useState(10000),
    [rpm, r] = useState(12),
    [growth, g] = useState(20),
    [burst, b] = useState(1),
    [limit, l] = useState(100);
  const target = forecast(users, rpm, growth, burst);
  const [rows, record] = useState<ReturnType<typeof benchmark>>([]),
    [busy, wait] = useState(false);
  const [plan, propose] = useState<ReturnType<typeof sizeForTarget>>();
  const best = rows.filter((x) => x.pass).at(-1);
  return (
    <>
      <h1>Capacity planner</h1>
      <p>
        Estimate the workload for {name} and test how many requests the current
        design can handle. Hardware sizing still requires real measurements.
      </p>
      <div className="two">
        <section
          className="card"
          onChange={() => {
            record([]);
            propose(undefined);
          }}
        >
          <fieldset disabled={busy}>
            <NumberBox
              value={users}
              title="Active users"
              set={u}
              max={10000000}
            />
            <NumberBox
              value={rpm}
              title="Requests per user per minute"
              set={r}
              max={6000}
            />
            <NumberBox
              value={growth}
              title="Expected growth (%)"
              set={g}
              min={0}
              max={1000}
            />
            <NumberBox
              value={burst}
              title="Peak multiplier"
              set={b}
              max={100}
            />
            <NumberBox
              value={limit}
              title="P95 target (ms)"
              set={l}
              max={60000}
            />
          </fieldset>
        </section>
        <section className="card">
          <div className="micro">Projected peak</div>
          <h2 className="figure">{num(target)} req/s</h2>
          <p>
            {num((users * rpm) / 60)} requests per second × {1 + growth / 100}{" "}
            growth factor × {burst} peak factor.
          </p>
          <p>
            Pass criteria are zero losses, at least 99% complete, and P95 within{" "}
            {limit} ms. Trials use the current {c.pattern} pattern.
          </p>
          {target > 5000 && (
            <p role="alert">
              This exceeds the simulator limit. Testing up to 5,000 req/s only.
            </p>
          )}
          <button
            className="primary"
            disabled={!target || !limit || busy}
            onClick={() => {
              wait(true);
              setTimeout(() => {
                const rate = Math.min(5000, target);
                record(benchmark(c, rate, limit));
                propose(sizeForTarget(c, rate, limit));
                wait(false);
              }, 40);
            }}
          >
            {busy ? "Testing…" : "Test capacity"}
          </button>
          {!!rows.length && (
            <>
              <p>
                {best
                  ? "Highest passing sample · " + num(best.rate) + " req/s"
                  : "No tested rate met all three targets."}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Req/s</th>
                    <th>Losses</th>
                    <th>P95 ms</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.rate}>
                      <td>{num(x.rate)}</td>
                      <td>{num(x.failed)}</td>
                      <td>{x.p95}</td>
                      <td style={{ color: x.pass ? "var(--mint)" : "#fda288" }}>
                        {x.pass ? "Pass" : "Fail"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {plan && (
                <div className="lesson">
                  <h3>Capacity check at {num(plan.trial.rate)} req/s</h3>
                  {plan.changes.map((x) => (
                    <p key={x.id}>
                      {x.name} · {num(x.before)} → {num(x.after)} req/s per
                      instance
                    </p>
                  ))}
                  <p>
                    {plan.pass
                      ? plan.changes.length
                        ? "This trial passes."
                        : "The current design passes."
                      : "No passing configuration found in the limited trials. Check failure windows, throttling and latency."}{" "}
                    {num(plan.end.failed)} losses · {plan.end.p95} ms P95.
                  </p>
                  {!!plan.changes.length && (
                    <>
                      <small>
                        The trial increases one busy component by 50% at a time,
                        up to five times. Revisit hourly prices after resizing.
                      </small>
                      <button
                        className="choice"
                        onClick={() => create(name + " trial", plan.trial)}
                      >
                        Open resized copy
                      </button>
                    </>
                  )}
                </div>
              )}
              <button
                className="choice"
                onClick={() =>
                  create(name + " forecast", {
                    ...c,
                    rate: Math.min(5000, target),
                  })
                }
              >
                Inspect target in a copy
              </button>
              <button onClick={() => go("Generate")}>
                Try another architecture
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}
function Pricing({ name, profile, c }: Props) {
  const key = "rushlab.prices." + JSON.stringify([profile, name]);
  const [rates, change] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  });
  const [hours, h] = useState(730),
    [budget, b] = useState(300);
  const frames = useMemo(() => simulate(c), [c]);
  const { rows, total } = estimate(c, frames, hours, rates);
  function update(next: Record<string, number>) {
    change(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  return (
    <>
      <h1>Cost estimator</h1>
      <p>
        Estimate a month of running {name}. Rates are editable teaching examples
        in USD, excluding data transfer, taxes and storage volume.
      </p>
      <div className="two">
        <section className="card">
          <NumberBox value={hours} title="Hours per month" max={744} set={h} />
          <NumberBox
            value={budget}
            title="Budget (USD)"
            max={1000000}
            set={b}
          />
        </section>
        <section className="card">
          <div className="micro">Monthly estimate</div>
          <h2 className="figure">${total.toFixed(2)}</h2>
          <progress max={budget || 1} value={total} />
          <p>
            ${Math.abs(budget - total).toFixed(2)}{" "}
            {total > budget ? "over budget" : "remaining"}
          </p>
        </section>
      </div>
      <section className="card">
        <h2>Component rates</h2>
        <p>
          The average instance count comes from this simulation. The estimate
          assumes the same traffic pattern repeats for the selected hours.
        </p>
        <table>
          <thead>
            <tr>
              <th>Node</th>
              <th>Avg. count</th>
              <th>$/hour</th>
              <th>$/month</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ n, price, copies, total }) => (
              <tr key={n.id}>
                <td>{n.name}</td>
                <td>{copies.toFixed(2)}</td>
                <td>
                  <input
                    className="price"
                    type="number"
                    min={0}
                    max={10000}
                    step=".001"
                    aria-label={n.name + " hourly rate"}
                    value={price || ""}
                    placeholder="0"
                    onChange={(e) =>
                      update({
                        ...rates,
                        [n.id]: Math.min(10000, Math.max(0, +e.target.value)),
                      })
                    }
                  />
                </td>
                <td>{total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="bordered" onClick={() => update({})}>
          Reset rates
        </button>
      </section>
    </>
  );
}
export function Planner(p: Props) {
  if (p.page === "Generate") return <Generator {...p} />;
  const problem = validate(p.c);
  if (problem)
    return (
      <>
        <h1>{p.page}</h1>
        <p>{problem}</p>
        <button className="primary" onClick={() => p.go("Studio")}>
          Complete design
        </button>
      </>
    );
  return p.page === "Costs" ? <Pricing {...p} /> : <Capacity {...p} />;
}
