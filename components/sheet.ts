import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

// The explanation panel on phones: rests at three heights, follows the finger, and a flick moves it one height.
export type Height = "peek" | "half" | "full";
const PEEK = 92;
const ORDER: Height[] = ["full", "half", "peek"];

export const isPhone = () => matchMedia("(max-width:860px)").matches;

export function useSheet(panel: RefObject<HTMLElement | null>, scroll: RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState<Height>("half");
  const now = useRef<Height>("half");
  const off = useRef(0);
  const drag = useRef<{ id: number; y: number; at: number; moved: boolean; lastY: number; lastT: number; speed: number } | null>(null);
  // .panel in globals.css sets where the full height ends; it is lower while a guest's notice is shown.
  const offset = (h: Height) => (h === "full" ? 0 : innerHeight - (panel.current?.offsetTop ?? 0) - (h === "half" ? innerHeight / 2 : PEEK));
  const room = (px: number) => { if (scroll.current) scroll.current.style.marginBottom = px ? `${px}px` : ""; };

  function go(h: Height) {
    const p = panel.current;
    if (!p) return;
    now.current = h;
    setHeight(h);
    if (!isPhone()) { p.style.transform = ""; room(0); return; }
    const to = offset(h);
    if (to < off.current) room(to); // growing: the text is there before the sheet arrives
    off.current = to;
    p.style.transform = `translateY(${to}px)`;
    Promise.allSettled(p.getAnimations().map((a) => a.finished)).then(() => { if (now.current === h && !drag.current && isPhone()) room(to); });
  }

  useEffect(() => {
    const fit = () => go(now.current);
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  const end = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    panel.current!.classList.remove("drag");
    panel.current!.getBoundingClientRect(); // apply that before moving, so the move is animated
    if (!d.moved) return go(e.type === "pointerup" ? ({ peek: "half", half: "full", full: "peek" } as const)[now.current] : now.current);
    const fast = Math.abs(d.speed) > 0.4 && e.timeStamp - d.lastT < 80;
    const flick = fast && (d.speed < 0 ? ORDER.findLast((h) => offset(h) < off.current) : ORDER.find((h) => offset(h) > off.current));
    go(flick || ORDER.toSorted((a, b) => Math.abs(offset(a) - off.current) - Math.abs(offset(b) - off.current))[0]);
  };

  const handle = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      const p = panel.current;
      if (!p || !isPhone() || drag.current || e.button) return;
      const at = new DOMMatrix(getComputedStyle(p).transform).m42; // catch it even while it is moving
      drag.current = { id: e.pointerId, y: e.clientY, at, moved: false, lastY: e.clientY, lastT: e.timeStamp, speed: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
      p.classList.add("drag");
      p.style.transform = `translateY(${at}px)`;
    },
    onPointerMove(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const by = e.clientY - d.y;
      if (!d.moved && Math.abs(by) > 5) { d.moved = true; room(0); }
      if (e.timeStamp > d.lastT) { d.speed = (e.clientY - d.lastY) / (e.timeStamp - d.lastT); d.lastY = e.clientY; d.lastT = e.timeStamp; }
      const raw = d.at + by;
      const max = offset("peek");
      off.current = raw < 0 ? raw * 0.2 : raw > max ? max + (raw - max) * 0.2 : raw; // resists past the ends
      panel.current!.style.transform = `translateY(${off.current}px)`;
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  const step = (by: 1 | -1) => go(ORDER[Math.max(0, Math.min(2, ORDER.indexOf(now.current) + by))]);
  return { height, now, go, step, handle };
}
