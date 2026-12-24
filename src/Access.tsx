import { useEffect, useState, type ReactNode } from "react";
import {
  CloudCheck,
  FolderLock,
  LogOut,
  ShieldCheck,
  UserRound,
  Box,
} from "lucide-react";
import {
  api,
  cloudOrigin,
  connect,
  hosted,
  signInPath,
  signOutPath,
  signedIn,
  syncNow,
  useSyncStatus,
  type Account,
} from "./storage";
import { Art } from "./art";
import "./access.css";

function markGuest(on: boolean) {
  try {
    if (on) sessionStorage.setItem("rushlab.visitor", "yes");
    else sessionStorage.removeItem("rushlab.visitor");
  } catch {}
}
function hasGuest() {
  try {
    return sessionStorage.getItem("rushlab.visitor") === "yes";
  } catch {
    return false;
  }
}
function rememberRoute() {
  markGuest(false);
  try {
    sessionStorage.setItem("rushlab.destination", location.hash);
  } catch {}
}
function restoreRoute() {
  try {
    const target = sessionStorage.getItem("rushlab.destination");
    sessionStorage.removeItem("rushlab.destination");
    if (target?.startsWith("#") && !location.hash)
      history.replaceState(null, "", target);
  } catch {}
}
export function LoginLink({ register = false }: { register?: boolean }) {
  const url = hosted
    ? signInPath
    : cloudOrigin +
      "/?enter=" +
      (register ? "register" : "login") +
      location.hash;
  return (
    <a
      className="accessPrimary"
      target="_top"
      href={url}
      onClick={rememberRoute}
    >
      <ShieldCheck size={19} />
      Continue with ChatGPT
    </a>
  );
}
function Circuit() {
  return (
    <svg
      viewBox="0 0 540 220"
      className="accessCircuit"
      role="img"
      aria-label="Traffic flowing from users through two API servers into a database"
    >
      <defs>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#39505e" />
        </pattern>
      </defs>
      <rect width="540" height="220" fill="url(#dots)" opacity=".7" />
      {[
        "M66 110H143C187 110 168 49 212 49H328C372 49 353 110 397 110H474",
        "M66 110H143C187 110 168 171 212 171H328C372 171 353 110 397 110H474",
      ].map((path) => (
        <g key={path} fill="none" strokeLinecap="round">
          <path d={path} stroke="#265356" strokeWidth="3" />
          <path
            d={path}
            className="flow"
            stroke="#69f8cd"
            strokeWidth="3"
            strokeDasharray="8 98"
          />
        </g>
      ))}
      {(
        [
          ["users", 66, 110],
          ["server", 270, 49],
          ["server", 270, 171],
          ["db", 474, 110],
        ] as const
      ).map(([k, x, y]) => (
        <g key={x + ":" + y}>
          <circle cx={x} cy={y} r="46" fill="#12232b" stroke="#2d4d50" />
          <svg width="78" height="78" x={x - 39} y={y - 39}>
            <Art kind={k} />
          </svg>
        </g>
      ))}
    </svg>
  );
}
type Stage = "check" | "entrance" | "join" | "ready" | "guest" | "error";
export function Access({
  children,
}: {
  children: (account?: Account) => ReactNode;
}) {
  const [stage, show] = useState<Stage>(
    hosted ? "check" : hasGuest() ? "guest" : "entrance",
  );
  const [account, setAccount] = useState<Account>();
  const [register, tab] = useState(
    () => new URLSearchParams(location.search).get("enter") === "register",
  );
  const [name, setName] = useState("");
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  function enter(user: Account) {
    markGuest(false);
    restoreRoute();
    connect(user);
    setAccount(user);
    show("ready");
  }
  async function check() {
    const launch = new URLSearchParams(location.search).has("enter");
    if (launch) {
      rememberRoute();
      history.replaceState(null, "", "/" + location.hash);
    }
    try {
      const response = await api();
      if (response.status === 401) {
        if (launch) {
          location.replace(signInPath);
          return;
        }
        show(hasGuest() ? "guest" : "entrance");
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!data.name) {
        show("join");
        return;
      }
      enter(data);
    } catch {
      show("error");
    }
  }
  useEffect(() => {
    if (hosted) void check();
  }, []);
  useEffect(() => {
    if (stage !== "ready") return;
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("rushlab-access")
        : null;
    if (channel)
      channel.onmessage = (e) => {
        if (e.data === "exit") location.reload();
      };
    return () => channel?.close();
  }, [stage]);
  async function create() {
    if (!name.trim() || busy) return;
    wait(true);
    try {
      const r = await api("POST", { name: name.trim() });
      if (r.status === 409) {
        await check();
        return;
      }
      if (!r.ok) throw Error();
      enter(await r.json());
    } catch {
      warn(
        "Could not create your profile. Check your connection and try again.",
      );
    } finally {
      wait(false);
    }
  }
  if (stage === "ready" || stage === "guest") return children(account);
  const join = stage === "join";
  return (
    <div className="access">
      <div className="accessInner">
        <section className="accessIntro">
          <div className="brand">
            <svg viewBox="0 0 38 32" aria-hidden="true">
              <path
                fill="currentColor"
                d="M0 28L12 4h7L7 28zm11 0L23 4h7L18 28zm11 0 8-16h7l-8 16z"
              />
            </svg>
            RushLab
          </div>
          <h1>
            Build a backend.
            <br />
            <em>Put it to the test.</em>
          </h1>
          <p>
            Draw your architecture, simulate real traffic patterns and see where
            requests slow down.
          </p>
          <Circuit />
        </section>
        <section className="accessPanel" aria-label="Workspace access">
          {stage === "check" ? (
            <p role="status">Opening RushLab…</p>
          ) : stage === "error" ? (
            <>
              <h2>Couldn’t load your account</h2>
              <p>
                Your saved projects are still separate from this browser’s guest
                workspace.
              </p>
              <button className="primary" onClick={() => location.reload()}>
                Try again
              </button>
            </>
          ) : join ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void create();
              }}
            >
              <div className="accessIcon">
                <UserRound />
              </div>
              <h2>Set up your profile</h2>
              <p>
                Your ChatGPT sign-in is verified. Choose a name for your RushLab
                workspace.
              </p>
              <label>
                Display name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={32}
                  autoComplete="nickname"
                  placeholder="Your name"
                />
              </label>
              <button className="primary" disabled={!name.trim() || busy}>
                {busy ? "Creating…" : "Create workspace"}
              </button>
              {error && <p role="alert">{error}</p>}
              <a href={signOutPath} target="_top" className="switchAccount">
                Use a different account
              </a>
            </form>
          ) : (
            <>
              <div className="accessTabs">
                {["Log in", "Register"].map((t, i) => (
                  <button
                    key={t}
                    aria-pressed={register === !!i}
                    onClick={() => tab(!!i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <h2>{register ? "Create your workspace" : "Welcome back"}</h2>
              <p>
                {register
                  ? "Verify your identity with ChatGPT, then choose a RushLab display name. Your projects are private until you share them."
                  : "Log in to reopen your projects, simulation history and interview scores on any device."}
              </p>
              <LoginLink register={register} />
              <div className="accessDetail">
                <FolderLock size={16} />
                <span>RushLab never sees your password.</span>
              </div>
            </>
          )}
          {!join && stage !== "check" && (
            <>
              <div className="or">or</div>
              <button
                className="guestEnter"
                onClick={() => {
                  markGuest(true);
                  show("guest");
                }}
              >
                <Box />
                Continue as guest
              </button>
              <small>Guest projects stay in this browser.</small>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export function AccountPanel({ name }: { name: string }) {
  const sync = useSyncStatus();
  if (!signedIn())
    return (
      <div className="accountPanel">
        <h3>
          <CloudCheck />
          Save across devices
        </h3>
        <p>
          Sign in for a private workspace. Export any guest project as JSON and
          import it after signing in to transfer it.
        </p>
        <LoginLink />
        <button
          className="choice"
          onClick={() => {
            markGuest(false);
            location.replace(location.pathname);
          }}
        >
          Back to login
        </button>
      </div>
    );
  return (
    <div className="accountPanel">
      <h3>
        <UserRound />
        {name}
      </h3>
      <p>
        Signed in with ChatGPT. Your designs, run history, prices and scores are
        saved to this account.
      </p>
      <p role="status">{sync}</p>
      {sync !== "Synced" && sync !== "Saving…" && (
        <>
          <p>
            Export your changes before reloading. Another session may have
            edited these projects.
          </p>
          <button onClick={syncNow}>Retry sync</button>
        </>
      )}
      {sync === "Saving…" ? (
        <button disabled>Saving changes…</button>
      ) : (
        <a
          className="choice"
          target="_top"
          href={signOutPath}
          onClick={() => {
            markGuest(false);
            if (typeof BroadcastChannel !== "undefined") {
              const c = new BroadcastChannel("rushlab-access");
              c.postMessage("exit");
              c.close();
            }
          }}
        >
          <LogOut size={16} />
          Log out
        </a>
      )}
    </div>
  );
}
