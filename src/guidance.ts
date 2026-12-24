import { meta } from "./art";
import {
  nextKinds,
  simulate,
  validate,
  type Config,
  type Block,
} from "./engine";
import { num, peak } from "./model";

type Kind = Block["kind"];
type Page =
  | "Home"
  | "Projects"
  | "Studio"
  | "Generate"
  | "Planner"
  | "Costs"
  | "Learn"
  | "Interview";
export type Action =
  | Page
  | "tour"
  | "compare"
  | "Share"
  | "History"
  | "Profiles"
  | "Challenges"
  | "Quick guide"
  | "Browse vs buy";
export type Answer = {
  text: string;
  action?: Action;
  label?: string;
  next?: Config;
  focus?: string;
};

const terms: Record<Kind, RegExp> = {
  replica: /\b(?:replicas?|read copies)\b/,
  shard: /\b(?:shards?|sharding|partitioning)\b/,
  gateway: /\b(?:gateways?|api gateway)\b/,
  limiter: /\b(?:rate limit\w*|throttl\w*)\b/,
  lb: /\b(?:lbs?|load ?balanc\w*)\b/,
  proxy: /\b(?:nginx|proxies|proxy)\b/,
  broker: /\b(?:brokers?|kafka|streaming bus)\b/,
  worker: /\b(?:workers?|consumers?)\b/,
  queue: /\b(?:queues?|buffers?|rabbitmq|sqs)\b/,
  cache: /\b(?:redis|caches?|caching)\b/,
  cdn: /\b(?:cdn|content delivery network)\b/,
  socket: /\b(?:web ?sockets?|sockets?|real.time chat)\b/,
  breaker: /\b(?:breakers?|circuit)\b/,
  storage: /\b(?:object storage|s3|blob storage)\b/,
  db: /\b(?:database[s]?|db|sql|postgres\w*|mysql|mongo\w*)\b/,
  server: /\b(?:servers?|api|backend)\b/,
  users: /\b(?:users?|clients?|visitors?)\b/,
};
export function findTopic(s: string, c: Config, n?: Block) {
  const named = c.nodes
    .filter((x) => x.name.trim().length > 2 && s.includes(x.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
  const matches = (Object.keys(terms) as Kind[]).filter((k) =>
    terms[k].test(s),
  );
  const kind = named?.kind ?? matches[0];
  const nodes = c.nodes.filter((x) => x.kind === kind);
  const node =
    named ??
    (n && (!kind || n.kind === kind)
      ? n
      : nodes.length === 1
        ? nodes[0]
        : undefined);
  return { node, kind: kind ?? node?.kind, matches };
}
const pages: Record<string, string> = {
  Home: "Open Studio to edit the current workspace. Pick a template below to create a fresh copy, or choose Generate to describe an app.",
  Projects:
    "Select a saved project to edit it. Manage or import opens the JSON importer and duplicate option. New project starts a blank design.",
  Studio:
    "Pick a component to edit it. Click the canvas background for traffic settings. Choose Connect and click two nodes in order. Run simulation when the route is complete.",
  Generate:
    "Describe an app, for example “Photo sharing at 1,500 req/s”. Check the workload and service layout, then choose Create in studio.",
  Planner:
    "Enter active users and calls per minute, then expected growth and peak multiplier. Test capacity runs several samples and checks losses, completion and P95.",
  Costs:
    "Edit the hourly rate of each component. The monthly estimate multiplies each rate by average instances and operating hours. It excludes transfer, volume and taxes.",
  Learn:
    "Choose a component and open its example. Try a quiz question or a challenge. In challenges, only change the setting named in the brief.",
  Interview:
    "Start a five-minute brief. Keep the traffic mix fixed, check the total capacity limit and submit from Studio to see all five scoring criteria.",
};
const help: [RegExp, string, Action, string][] = [
  [
    /\b(?:sign ?in|log ?in|register|profile|account|sign ?out|log ?out|sync|password|privacy|private|another device)\b/,
    "Use Profile to sign in with ChatGPT or log out. New users choose a display name after verification. Guest work stays in this browser. To move a design, export JSON first and import it from Projects after signing in.",
    "Profiles",
    "Open profile",
  ],
  [
    /\b(?:import|upload|\.json file|duplicate|delete (?:a |my )?(?:project|workspace)|rename (?:a |my )?project|blank canvas|new (?:project|workspace))\b/,
    "In Projects choose Manage or import. Enter an optional workspace name, then choose Import for a complete design or run JSON file, Duplicate for a copy, or Blank to start over.",
    "Projects",
    "Open projects",
  ],
  [
    /\b(?:history|old run|previous runs?|restore|recover|past results|compare runs?)\b/,
    "History keeps the last 12 manual runs per profile. Restore a copy to edit it or compare it against your current diagram. For a quick comparison, change one setting, run again and choose Compare.",
    "History",
    "View runs",
  ],
  [
    /\b(?:export|share|send|download|png|pdf|svg|mermaid|json|print|save)\b/,
    "Share exports diagrams as PNG, SVG or Mermaid. For an editable copy, use JSON or a design link. A link contains the diagram and component labels. Choose Print report / PDF for measurements.",
    "Share",
    "Open sharing",
  ],
  [
    /\b(?:zoom|disconnect|delete|remove|undo|redo|pan|move)\b/,
    "Use Select to move a node. Select a line or component, then remove it using the toolbar. Undo and Redo reverse recent edits in this workspace. Use the zoom controls in the canvas corner.",
    "Studio",
    "Open studio",
  ],
  [
    /\b(?:weighted|round robin|least outstanding|routing|polic\w+)\b/,
    "Round robin takes turns. Weighted routing sends more requests to larger servers. Least outstanding picks the server with the least unfinished work. Select a load balancer and choose Compare policies to test all three.",
    "Studio",
    "Test routing",
  ],
  [
    /\b(?:auto ?scal\w*|scaling|scale up|scale down|instances?)\b/,
    "Select an API server and enable Automatic scaling. Set minimum, maximum and utilization thresholds. The pool changes by one instance after the delay. Try a spike and inspect the instance count during replay.",
    "Studio",
    "Edit scaling",
  ],
  [
    /\b(?:outage|downtime|offline|packet loss|network|failover|crash\w*|breaks? down|goes down)\b/,
    "Select a node and enable Simulate outage. Choose when it stops and recovers. For packet loss or extra delay click the background and enable Network fault. A load balancer skips offline targets, but interrupted requests can still fail.",
    "Studio",
    "Plan a failure",
  ],
  [
    /\b(?:pause|playback|replay|rewind|timeline|scrub)\b/,
    "After a run, drag the replay slider to inspect a second. Watch the queue and instance count. Finish run returns to the totals.",
    "Studio",
    "Open studio",
  ],
  [
    /\b(?:challenge\w*|targets)\b/,
    "Choose a challenge, keep all other settings unchanged, then run again. Open View targets for feedback. If other edits interfere, restore the original template from the workspace menu.",
    "Challenges",
    "View challenges",
  ],
  [
    /browse.*buy|read.heavy|write.heavy/,
    "Browse vs buy runs two fixed workloads so you can isolate the effect of the read share. More writes go through to storage even when every read hits the cache.",
    "Browse vs buy",
    "Run experiment",
  ],
  [
    /interview|test me|practi[cs]e exam|timed/,
    pages.Interview,
    "Interview",
    "Open interviews",
  ],
  [
    /\b(?:quiz|learn|lessons?|glossary)\b/,
    pages.Learn,
    "Learn",
    "Open lessons",
  ],
  [
    /\b(?:cost\w*|bill\w*|money|price\w*|budget|spend|monthly|cheaper)\b/,
    pages.Costs,
    "Costs",
    "Estimate costs",
  ],
  [
    /\b(?:generate\w*|recipe|template|build (?:a|an|my)|design (?:a|an|my)|create (?:a|an|my) (?:system|app|architecture))\b/,
    pages.Generate,
    "Generate",
    "Generate design",
  ],
  [
    /\b(?:forecast|how many users|users can|capacity plan\w*|size my|peak multiplier|how much traffic|active users)\b/,
    pages.Planner,
    "Planner",
    "Test capacity",
  ],
];
export function guidance(
  s: string,
  c: Config,
  n?: Block,
  page = "Studio",
): Answer | undefined {
  const { node, kind, matches } = findTopic(s, c, n);
  const problem = validate(c);
  const setup = { action: "Studio" as const, label: "Open studio" };
  const context = pages[page] ?? pages.Studio;
  if (
    /what (?:do i do|now|next|should i do)|how (?:to |do i )?use (?:this|it)|^help[!? ]*$|where am i|what is this page/.test(
      s,
    )
  )
    return { text: context };
  if (/rushbot|chat ?bot|robot|chat bubble/.test(s))
    return {
      text: "Drag the mint circle with your mouse or finger. With the button focused, use the arrow keys to move it or Home to reset it. I can explain RushLab tools, read your diagram and test changes. My answers use built-in rules.",
    };
  if (
    /\b(connect\w*|link|wire|attach|route|edges?|arrows?|where.*(?:place|put))\b/.test(
      s,
    ) &&
    !s.includes("share")
  ) {
    const explain = kind
      ? nextKinds[kind].length
        ? "Allowed destinations after " +
          meta[kind].title +
          " include " +
          nextKinds[kind].map((k) => meta[k].title).join(", ") +
          "."
        : meta[kind].title +
          " is a destination. Draw incoming connections to it."
      : "Start with Users → API server → Database.";
    return {
      ...setup,
      text:
        (problem ? problem + " " : "") +
        "Choose Connect, click the source, then the destination. " +
        explain,
    };
  }
  if (
    /(?:can.t|cannot|why|error|invalid|not working|unable|won.t|missing|broken|stuck)/.test(
      s,
    ) &&
    problem &&
    !/login|account|register/.test(s)
  )
    return {
      ...setup,
      text:
        problem +
        " Start with Users → API server → Database. Every node needs a path from Users to storage. Remove loops or unused nodes.",
    };
  if (
    /(?:run (?:a |the )?simulation|how.*run|change.*traffic|spike|steady|ramp|duration)/.test(
      s,
    ) &&
    !s.includes("compare")
  )
    return {
      ...setup,
      text:
        (problem ? problem + " " : "") +
        "Click the empty canvas, set Requests / sec, pattern and duration, then Run simulation. Steady keeps the rate constant, Ramp builds up, and Spike tests a burst. The limit is 5,000 req/s for 60 seconds.",
    };
  // Durations, thresholds and user counts cannot be interpreted as capacities.
  if (
    /\b(?:outage|downtime|offline|crash\w*|goes down|fails?|failure|packet loss|network fault)\b/.test(
      s,
    )
  ) {
    const fault = help.find(([re]) => re.test("outage"))!;
    const extra = node?.outage
      ? " " +
        node.name +
        " is scheduled offline from second " +
        node.outage.start +
        " to " +
        node.outage.end +
        "."
      : "";
    return { text: fault[1] + extra, ...setup };
  }
  if (/\d[\d,]*\s*(?:active |concurrent )?(?:users?|visitors?)\b/.test(s)) {
    return {
      text:
        "A user count alone doesn’t specify a request rate. Estimate how many API calls each active user makes per minute, then divide the total by 60. " +
        pages.Planner,
      action: "Planner",
      label: "Open planner",
    };
  }
  if (
    !problem &&
    !/\b(?:seconds?|minutes?|ms|instances?|thresholds?|delay|buffer|budget|price|latency|p95)\b|\d\.\d|\d\s*(?:s|ms|k|m)\b/.test(
      s,
    ) &&
    (!s.includes("%") || /hit rate|cache hits/.test(s)) &&
    /what if|try |increase|raise|change|double|reduce|set |instead|what about|handle|test (?:at|with)/.test(
      s,
    )
  ) {
    const value = Number(
      s
        .replace(/,/g, "")
        .match(/\b(\d+)\b(?!\s*(?:to|from)\b)(?=[^0-9]*$)/)?.[1],
    );
    const onlyName =
      node &&
      s.includes(node.name.toLowerCase()) &&
      !/\d/.test(s.replace(node.name.toLowerCase(), ""));
    if ((value && !onlyName) || s.includes("double")) {
      const traffic =
        /traffic|peak|incoming|load of|workload/.test(s) ||
        kind === "users" ||
        (!kind && /rps|req\/s|requests per second/.test(s));
      const hit = /hit rate|cache hits/.test(s);
      const target = hit
        ? "Cache hit rate"
        : traffic
          ? "Peak traffic"
          : node?.name;
      if (!target || (!node && !traffic && !hit))
        return {
          text: "Which component should I change? Select it in Studio or name it, for example “What if Database handles 1,200 req/s?”",
        };
      const amount =
        (onlyName ? 0 : value) ||
        2 * (hit ? c.hit : traffic ? c.rate : node!.capacity);
      if (
        !Number.isSafeInteger(amount) ||
        amount > (hit ? 100 : traffic ? 5000 : 100000)
      )
        return {
          text:
            "The maximum for " +
            target +
            " is " +
            num(hit ? 100 : traffic ? 5000 : 100000) +
            ".",
        };
      const next = hit
        ? { ...c, hit: amount }
        : traffic
          ? { ...c, rate: amount }
          : {
              ...c,
              nodes: c.nodes.map((x) =>
                x === node ? { ...x, capacity: amount } : x,
              ),
            };
      const [a, b] = [c, next].map((cfg) => simulate(cfg).at(-1)!);
      const time = (f: typeof a) =>
        f.completed ? num(f.p95) + " ms" : "unavailable";
      return {
        text:
          target +
          " at " +
          num(amount) +
          (hit ? "%" : " req/s") +
          "\nRejections: " +
          num(a.failed) +
          " → " +
          num(b.failed) +
          "\nP95: " +
          time(a) +
          " → " +
          time(b) +
          "\nThe original stays unchanged until you apply this trial.",
        action: "compare",
        label: "Apply trial and compare",
        next,
        focus: node?.id,
      };
    }
  }
  if (/p95|percentile|latency/.test(s) && !s.includes("reduce")) {
    const last = !problem ? simulate(c).at(-1) : undefined;
    return {
      text:
        (last?.completed
          ? "In this design 95% of completed requests finish within " +
            num(last.p95) +
            " ms. "
          : "P95 is the time within which 95% of completed requests finish. ") +
        "Queueing and network delays can raise P95. Rejected and unfinished requests are excluded, so check the loss count too.",
      ...setup,
    };
  }
  if (
    /throughput|in.flight|pending|unfinished|difference.*completed|number.*sent/.test(
      s,
    ) &&
    !problem
  ) {
    const f = simulate(c).at(-1)!;
    return {
      text:
        num(f.sent) +
        " sent = " +
        num(f.completed) +
        " completed + " +
        num(f.failed) +
        " rejected + " +
        num(f.sent - f.completed - f.failed) +
        " still in flight. Average throughput is " +
        num(f.completed / f.second) +
        " completions per second. Requests can be waiting when the simulation stops.",
    };
  }
  const match = help.find(([re]) => re.test(s));
  if (match) return { text: match[1], action: match[2], label: match[3] };
  if (/read share|hit rate|writes|cache hit|read ratio/.test(s))
    return {
      text:
        "Your reads are " +
        c.reads +
        "% of traffic. At a " +
        c.hit +
        "% hit rate, a warm cache can serve about " +
        num((c.reads * c.hit) / 100) +
        "% of all arrivals. If all requests pass through it, about " +
        num(c.rate * (1 - (c.reads * c.hit) / 10000)) +
        " req/s still reach storage at peak. Writes always pass through.",
      ...setup,
    };
  if (/(?:add |insert |drag |create )/.test(s) && kind)
    return {
      text:
        "Search for " +
        meta[kind].title +
        " in Studio. Click it or drag it onto the canvas. Then use Connect to attach it to the request path. " +
        meta[kind].help,
      ...setup,
    };
  if (/difference|versus| vs |compare/.test(s) && matches.length > 1)
    return {
      text: matches
        .slice(0, 2)
        .map((k) => meta[k].title + " · " + meta[k].help)
        .join("\n\n"),
    };
  if (
    node &&
    !problem &&
    /red|yellow|busy|bottleneck|saturat|overload|dropp|loss|rejected|rejecting|why|utili[sz]|this node|capacity|queue length/.test(
      s,
    )
  ) {
    const frames = simulate(c),
      f = frames.at(-1)!,
      p = peak(frames, node.id);
    return {
      focus: node.id,
      text:
        node.name +
        " peaked at " +
        num(p) +
        "% utilization, rejected " +
        num(f.rejected[node.id]) +
        " requests and had up to " +
        num(Math.max(...frames.map((t) => t.queued[node.id]))) +
        " waiting at a sample. " +
        (node.outage
          ? "Check the outage window before changing capacity."
          : p >= 98
            ? "Red means at least 98% busy. Ask “What if I double it?” to test more capacity."
            : "A red node is at least 98% busy. Check other tiers before adding capacity."),
      ...setup,
    };
  }
  if (/red|yellow|colour|color|green|utili[zs]ation/.test(s))
    return {
      text: "Green is below 85% utilization, amber is 85% to under 98%, and red is at least 98%. The overview shows peak utilization. Use replay to see when a node got busy.",
    };
  if (
    kind &&
    !/analy|bottleneck|improve|fix|optimi|slow|problem|reject|failing|wrong|diagnos/.test(
      s,
    )
  ) {
    const routes = node
      ? c.edges
          .filter(([a]) => a === node.id)
          .map(([, b]) => c.nodes.find((x) => x.id === b)?.name)
          .filter(Boolean)
      : [];
    return {
      focus: node?.id,
      text:
        meta[kind].title +
        " · " +
        meta[kind].help +
        (node && node.kind !== "users"
          ? " " + node.name + " is set to " + num(node.capacity) + " req/s."
          : "") +
        (routes.length ? " Its next stop is " + routes.join(" or ") + "." : ""),
      label: "Explore examples",
      action: "Learn",
    };
  }
  if (/^(?:hi|hello|hey|help me)\b/.test(s)) return { text: context };
}
