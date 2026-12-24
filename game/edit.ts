import { C, colors, hash } from "./palette";
import { cells, footprint, prop, registry, trees, type Prop } from "./items";
import { inside, tile, index, ground, pick, valid, type Tile } from "./world";
import {
  cancel,
  changeProp,
  commitStroke,
  cycle,
  historyStep,
  invalidate,
  notify,
  state,
  update,
} from "./store";
import { canvas } from "./art";

type Point = { x: number; y: number };
type Axis = "w" | "d" | "h";
type Handle = Point & { axis: Axis };
export type Hit = {
  p: Prop;
  x: number;
  y: number;
  w: number;
  h: number;
  mask: () => Uint8ClampedArray;
};
export function editor(
  surface: HTMLCanvasElement,
  camera: Point,
  signal: AbortSignal,
  feedback: (p: Prop | null) => void,
) {
  const hits: Hit[] = [],
    handles: Handle[] = [],
    pointers = new Map<number, Point>();

  let cursor: Point | null = null,
    anchor: Point | null = null,
    first: Point | null = null,
    drag: Prop | null = null,
    handle: Axis | null = null;
  let moved = false,
    pan = false,
    pinch = 0,
    level = 0,
    space = false,
    brush = new Map<number, [Tile, Tile]>(),
    lastCell = -1;
  const coords = (p: Point) => ({
    x: Math.floor(camera.x + (p.x - surface.width / 2) / state().zoom),
    y: Math.floor(camera.y + (p.y - surface.height / 2) / state().zoom),
  });
  const cell = (p: Point) => {
    const q = coords(p);
    return pick(state().world, q.x, q.y);
  };
  const hit = (p: Point) => {
    const { x, y } = coords(p);
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i],
        dx = x - h.x,
        dy = y - h.y;
      if (dx < 0 || dy < 0 || dx >= h.w || dy >= h.h) continue;
      if (h.mask()[(dy * h.w + dx) * 4 + 3]) return h.p;
    }
    return null;
  };
  function preview(): Prop | null {
    const { item, variant, rotation } = state();
    if (!cursor || pan) return null;
    const at = cell(cursor);
    if (drag && first && moved) {
      if (handle) {
        const dx = (cursor.x - first.x) / state().zoom,
          dy = (cursor.y - first.y) / state().zoom;
        const sign = (handle === "w") !== (drag.r % 2 === 1) ? 1 : -1;
        const value =
          handle === "h"
            ? Math.min(60, Math.max(12, drag.h - Math.round(dy)))
            : Math.max(
                2,
                Math.min(
                  12,
                  drag[handle] + Math.round((dx * sign + dy * 0.5) / 5),
                ),
              );
        return { ...drag, [handle]: value };
      }
      const origin = cell(first);
      return {
        ...drag,
        x: drag.x + at.x - origin.x,
        y: drag.y + at.y - origin.y,
      };
    }
    return item ? prop(item, at.x, at.y, variant, rotation) : null;
  }
  function paint(x: number, y: number) {
    const { world, item, brush: size, variant, rotation } = state();
    if (
      !item ||
      (!registry[item].paint && !(trees.includes(item) && size > 1)) ||
      !inside(x, y) ||
      lastCell === index(x, y)
    )
      return;
    lastCell = index(x, y);
    const radius = (size - 1) / 2;
    for (let j = y - radius; j <= y + radius; j++)
      for (let i = x - radius; i <= x + radius; i++) {
        if (!inside(i, j)) continue;
        if (trees.includes(item)) {
          if ((i === x && j === y) || hash(i, j) < 0.14) {
            const o = prop(item, i, j, variant, rotation);
            if (valid(world, o)) {
              changeProp(null, o);
              feedback(o);
            }
          }
          continue;
        }
        const k = index(i, j);
        if (
          brush.has(k) ||
          world.objects.some(
            (o) =>
              o.id !== "Bridge" &&
              Math.abs(o.x - i) < 8 &&
              Math.abs(o.y - j) < 8 &&
              cells(o).some(([u, v]) => u === i && v === j),
          )
        )
          continue;
        const old = world.tiles[k];
        const next = { ...old };
        if (item === "Raise") next.z = Math.min(4, old.z + 1);
        else if (item === "Lower") next.z = Math.max(0, old.z - 1);
        else if (item === "Flatten") next.z = level;
        else {
          next.kind = item;
          delete next.pond;
        }
        if (next.kind === old.kind && next.z === old.z) continue;
        brush.set(k, [old, next]);
        world.tiles[k] = next;
        invalidate(k);
      }
  }
  function finish() {
    commitStroke(brush);
    brush = new Map();
    lastCell = -1;
    anchor = null;
    drag = null;
    handle = null;
    first = null;
    pan = false;
    moved = false;
  }
  const distance = () => {
    const [a, b] = Array.from(pointers.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const bound = () => {
    camera.x = Math.min(880, Math.max(-880, camera.x));
    camera.y = Math.min(310, Math.max(-720, camera.y));
  };
  surface.addEventListener(
    "pointerdown",
    (e) => {
      cursor = { x: e.clientX, y: e.clientY };
      surface.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, cursor);
      if (pointers.size > 1) {
        finish();
        pinch = distance();
        return;
      }
      const { item, erase, selected, world, panel } = state();
      if (panel) update({ panel: null });
      first = anchor = cursor;
      const p = coords(cursor),
        at = cell(cursor);
      level = tile(world, at.x, at.y).z;
      if (e.button !== 0 || space) {
        pan = true;
        return;
      }
      if (selected)
        handle =
          handles.find((h) => Math.hypot(h.x - p.x, h.y - p.y) < 6)?.axis ??
          null;
      if (
        item &&
        (registry[item].paint || (trees.includes(item) && state().brush > 1))
      ) {
        paint(at.x, at.y);
        return;
      }
      if (item || erase) return;
      drag = handle ? selected : hit(cursor);
      pan = !drag;
      update({ selected: drag });
    },
    { signal },
  );
  surface.addEventListener(
    "pointermove",
    (e) => {
      cursor = { x: e.clientX, y: e.clientY };
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, cursor);
      if (pointers.size > 1) {
        const d = distance();
        if (Math.abs(d - pinch) > 45) {
          update({
            zoom: Math.max(2, Math.min(5, state().zoom + Math.sign(d - pinch))),
          });
          pinch = d;
        }
        return;
      }
      if (!anchor || !first) {
        surface.style.cursor =
          state().item || state().erase
            ? "crosshair"
            : hit(cursor)
              ? "pointer"
              : "grab";
        return;
      }
      if (Math.hypot(first.x - cursor.x, first.y - cursor.y) > 4) moved = true;
      const { item, zoom } = state();
      if (
        pan ||
        (moved &&
          item &&
          !registry[item].paint &&
          !(trees.includes(item) && state().brush > 1))
      ) {
        pan = true;
        camera.x -= (cursor.x - anchor.x) / zoom;
        camera.y -= (cursor.y - anchor.y) / zoom;
        bound();
      } else if (item && moved) {
        const a = cell(anchor),
          b = cell(cursor),
          n = Math.max(1, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
        for (let i = 1; i <= n; i++)
          paint(
            Math.round(a.x + ((b.x - a.x) * i) / n),
            Math.round(a.y + ((b.y - a.y) * i) / n),
          );
      }
      anchor = cursor;
    },
    { signal },
  );
  surface.addEventListener(
    "pointerup",
    (e) => {
      pointers.delete(e.pointerId);
      if (!first) return;
      const { erase, item, world } = state(),
        next = preview();
      if (!pan && cursor) {
        if (erase) {
          const obj = hit(cursor);
          if (obj) {
            changeProp(obj, null);
            feedback(null);
          } else {
            const { x, y } = cell(cursor),
              t = tile(world, x, y);
            if (
              inside(x, y) &&
              (registry[t.kind].group === "Paths" || t.kind === "Rice paddy")
            )
              commitStroke(
                new Map([[index(x, y), [t, { ...t, kind: "Grass" }]]]),
              );
          }
        } else if (
          next &&
          ((drag && moved) ||
            (item &&
              !registry[item].paint &&
              !(trees.includes(item) && state().brush > 1)))
        ) {
          if (valid(world, next, drag ?? undefined)) {
            changeProp(drag, next);
            feedback(next);
          } else notify("Choose a clear, level spot");
        } else if (brush.size) feedback(null);
      }
      finish();
      if (e.pointerType === "touch") cursor = null;
    },
    { signal },
  );
  surface.addEventListener(
    "pointercancel",
    (e) => {
      pointers.delete(e.pointerId);
      finish();
    },
    { signal },
  );
  surface.addEventListener(
    "pointerleave",
    () => {
      if (!first) cursor = null;
    },
    { signal },
  );
  surface.addEventListener("contextmenu", (e) => e.preventDefault(), {
    signal,
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const k = e.key.toLowerCase(),
        s = state();
      if (k === "escape") {
        finish();
        cancel();
      }
      if (k === " ") space = true;
      if (k === "z" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        finish();
        historyStep(e.shiftKey);
      }
      if (!e.metaKey && !e.ctrlKey && !first) {
        if (k === "r" || k === "v") cycle(k === "r");
        if ((k === "delete" || k === "backspace") && s.selected) {
          changeProp(s.selected, null);
          feedback(null);
        }
        if (k === "+" || k === "-")
          update({
            zoom: Math.max(2, Math.min(5, s.zoom + (k === "+" ? 1 : -1))),
          });
        if (k.startsWith("arrow")) {
          camera.x += k === "arrowleft" ? -12 : k === "arrowright" ? 12 : 0;
          camera.y += k === "arrowup" ? -12 : k === "arrowdown" ? 12 : 0;
          bound();
        }
      }
    },
    { signal },
  );
  window.addEventListener("keyup", () => (space = false), { signal });
  window.addEventListener(
    "blur",
    () => {
      space = false;
      pointers.clear();
      finish();
    },
    { signal },
  );
  window.addEventListener(
    "recenter",
    () => {
      camera.x = 0;
      camera.y = -4;
    },
    { signal },
  );
  const tint = canvas(256, 256),
    ink = tint.getContext("2d")!;
  const patterns = [C.red[3], C.leaf[5]].map((index) => {
    const tile = canvas(2, 2),
      brush = tile.getContext("2d")!;
    brush.fillStyle = colors[index];
    brush.fillRect(0, 0, 2, 1);
    brush.fillRect(0, 1, 1, 1);
    return ink.createPattern(tile, "repeat")!;
  });
  function outline(
    ctx: CanvasRenderingContext2D,
    p: Prop,
    ok: boolean,
    selected = false,
  ) {
    const { world } = state(),
      { x, y } = ground(world, p.x, p.y);
    const { w, d } = footprint(p);
    const a = w * 4,
      b = d * 4;
    ctx.fillStyle = colors[ok ? C.paper[3] : C.red[3]];
    function line(u: number, v: number, dx: number, dy: number) {
      for (let i = 0; i <= Math.abs(dx); i++)
        ctx.fillRect(
          u + i * Math.sign(dx),
          v + Math.floor((i * dy) / Math.abs(dx)),
          1,
          1,
        );
    }
    line(x - a + b, y - (a + b) / 2, 2 * a, a);
    line(x - a + b, y - (a + b) / 2, -2 * b, b);
    line(x + a - b, y + (a + b) / 2, -2 * a, -a);
    line(x + a - b, y + (a + b) / 2, 2 * b, -b);
    if (selected)
      for (const axis of registry[p.id].axes) {
        const sign = (axis === "w") !== (p.r % 2 === 1) ? 1 : -1;
        const h = {
          axis,
          x: axis === "h" ? x : x + sign * (a + b),
          y: axis === "h" ? y - p.h - 32 : y + (sign * (a - b)) / 2,
        };
        handles.push(h);
        ctx.fillStyle = colors[C.leaf[0]];
        ctx.fillRect(h.x - 3, h.y - 3, 7, 7);
        ctx.fillStyle = colors[C.paper[3]];
        ctx.fillRect(h.x - 2, h.y - 2, 5, 5);
      }
  }
  return {
    hits,
    handles,
    preview,
    outline,
    get dragged() {
      return moved ? drag : null;
    },
    get cursor() {
      return cursor ? coords(cursor) : null;
    },
    ghost(
      ctx: CanvasRenderingContext2D,
      p: Prop,
      draw: (ctx: CanvasRenderingContext2D) => void,
    ) {
      const { world, brush } = state(),
        at = ground(world, p.x, p.y);
      if (registry[p.id].paint) {
        const radius = (brush - 1) / 2;
        for (let i = -radius; i <= radius; i++)
          for (let j = -radius; j <= radius; j++) {
            const x = p.x + i,
              y = p.y + j;
            const open =
              inside(x, y) &&
              !world.objects.some(
                (o) =>
                  o.id !== "Bridge" &&
                  Math.abs(o.x - x) < 8 &&
                  Math.abs(o.y - y) < 8 &&
                  cells(o).some(([u, v]) => u === x && v === y),
              );
            outline(ctx, { ...p, x, y }, open);
          }
        return;
      }
      const ok = valid(world, p, drag ?? undefined);
      ink.setTransform(1, 0, 0, 1, 128 - at.x, 160 - at.y);
      ink.clearRect(at.x - 128, at.y - 160, 256, 256);
      draw(ink);
      ink.globalCompositeOperation = "source-atop";
      ink.fillStyle = patterns[Number(ok)];
      ink.fillRect(at.x - 128, at.y - 160, 256, 256);
      ink.globalCompositeOperation = "source-over";
      ctx.drawImage(tint, at.x - 128, at.y - 160);
      outline(ctx, p, ok);
    },
  };
}
