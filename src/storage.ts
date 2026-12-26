import { useSyncExternalStore } from "react";

export type Account = {
  name: string;
  revision: string;
  data: Record<string, unknown>;
};
export const accountOrigin = import.meta.env.VITE_ACCOUNT_URL || "";
export const hosted =
  typeof document !== "undefined" &&
  (!!document.querySelector("meta[name=rushlab-cloud]") || import.meta.env.DEV);
export async function authRequest(action: string, body?: unknown) { return fetch("/api/auth/" + action, { method: action === "me" ? "GET" : "POST", cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) }); }
export async function api(method = "GET", body?: unknown) {
  return fetch("/api/workspace", {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-RushLab": "workspace" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
}
let active: Account | undefined;
let status = "Saved locally";
const listeners = new Set<() => void>();
function notify(value: string) {
  status = value;
  listeners.forEach((l) => l());
}
export function useSyncStatus() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => status,
  );
}
let dirty = false;
let sending = false;
let timer: ReturnType<typeof setTimeout>;
export function connect(account: Account) {
  active = account;
  notify("Synced");
}
export const signedIn = () => !!active;
export function readLocal<T>(key: string, otherwise: T): T {
  if (active) return (active.data[key] as T) ?? otherwise;
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? otherwise;
  } catch {
    return otherwise;
  }
}
export function keep(key: string, data: unknown) {
  if (!active) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  if (JSON.stringify(active.data[key]) === JSON.stringify(data)) return true;
  active.data = { ...active.data, [key]: data };
  dirty = true;
  notify("Saving…");
  clearTimeout(timer);
  timer = setTimeout(syncNow, 350);
  return true;
}
export async function syncNow() {
  if (!active || !dirty || sending) return;
  sending = true;
  dirty = false;
  notify("Saving…");
  let ok = false;
  try {
    const r = await api("PUT", {
      revision: active.revision,
      data: active.data,
    });
    if (!r.ok) {
      dirty = true;
      notify(
        r.status === 409
          ? "Newer changes elsewhere"
          : r.status === 401
            ? "Sign-in expired"
            : r.status === 413
              ? "Storage limit reached"
              : "Sync failed",
      );
      return;
    }
    active.revision = (await r.json()).revision;
    ok = true;
    if (!dirty) notify("Synced");
  } catch {
    dirty = true;
    notify("Sync failed");
  } finally {
    sending = false;
    if (ok && dirty) void syncNow();
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (active && (dirty || sending)) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  window.addEventListener("online", syncNow);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && active) location.reload();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void syncNow();
  });
}
