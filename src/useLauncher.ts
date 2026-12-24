import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

type Point = { x: number; y: number };
const key = "rushlab.launcher";
const margin = 12,
  size = 48;
const clamp = (at: number, space: number) =>
  Math.max(margin, Math.min(at, space - size - margin));
function viewport() {
  const screen = window.visualViewport;
  return {
    width: screen?.width ?? innerWidth,
    height: screen?.height ?? innerHeight,
  };
}
function read(): Point | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? "null");
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
  } catch {}
  return null;
}
export function useLauncher(open: () => void) {
  const [position, set] = useState(read);
  const [bounds, resize] = useState(viewport);
  const drag = useRef<(Point & { id: number; dx: number; dy: number }) | null>(
    null,
  );
  const moved = useRef(false);
  useEffect(() => {
    const update = () => resize(viewport());
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);
  const { width, height } = bounds;
  const x = clamp(position?.x ?? width - size - 20, width);
  const y = clamp(position?.y ?? height - size - 20, height);
  function persist(p: Point | null) {
    set(p);
    try {
      localStorage.setItem(key, JSON.stringify(p));
    } catch {}
  }
  function move(e: PointerEvent<HTMLButtonElement>, end = false) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) moved.current = true;
    if (moved.current) {
      const p = {
        x: clamp(e.clientX - d.dx, width),
        y: clamp(e.clientY - d.dy, height),
      };
      if (end) persist(p);
      else set(p);
    }
    if (end) drag.current = null;
  }
  function keyboard(e: KeyboardEvent) {
    const step = e.shiftKey ? 48 : 12;
    if (e.key === "Home") {
      e.preventDefault();
      persist(null);
      return;
    }
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    persist({
      x: clamp(
        x + (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0),
        width,
      ),
      y: clamp(
        y + (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0),
        height,
      ),
    });
  }
  const panelStyle = {
    left: Math.max(
      margin,
      Math.min(x, width - Math.min(372, width - 32) - margin),
    ),
    bottom: Math.max(
      margin,
      Math.min(height - y - size, height - 540 - margin),
    ),
    right: "auto",
    maxHeight: Math.min(540, height - 2 * margin),
  };
  return {
    panelStyle,
    reset: () => persist(null),
    props: {
      style: { left: x, top: y, right: "auto", bottom: "auto" },
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (!e.isPrimary || e.button !== 0) return;
        moved.current = false;
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          id: e.pointerId,
          dx: e.clientX - x,
          dy: e.clientY - y,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => move(e),
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => move(e, true),
      onPointerCancel: () => {
        drag.current = null;
        moved.current = false;
      },
      onKeyDown: keyboard,
      onClick: (e: MouseEvent) => {
        if (!moved.current || e.detail === 0) open();
        moved.current = false;
      },
    },
  };
}
