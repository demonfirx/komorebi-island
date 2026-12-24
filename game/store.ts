import { create } from "zustand";
import {
  createWorld,
  inside,
  side,
  valid,
  type Tile,
  type World,
} from "./world";
import type { Season, Time } from "./palette";
import { registry, type Item, type Prop } from "./items";
export type Weather = "Auto" | "Clear" | "Rain" | "Snow" | "Windy";
export type Mode = "Build" | "Climate" | "Settings" | null;
export type Command = { apply: (forward: boolean) => void };
type State = {
  world: World;
  revision: number;
  time: Time;
  season: Season;
  weather: Weather;
  zoom: number;
  audio: boolean;
  debug: boolean;
  panel: Mode;
  item: Item | null;
  erase: boolean;
  variant: number;
  rotation: number;
  brush: number;
  selected: Prop | null;
  undo: Command[];
  redo: Command[];
  notice: string;
};
export const useIsland = create<State>(() => ({
  world: { version: 1, tiles: [], objects: [] },
  revision: 0,
  time: "Noon",
  season: "Spring",
  weather: "Clear",
  zoom: 3,
  audio: false,
  debug: false,
  panel: null,
  item: null,
  erase: false,
  variant: 0,
  rotation: 0,
  brush: 1,
  selected: null,
  undo: [],
  redo: [],
  notice: "",
}));
export const state = useIsland.getState,
  update = useIsland.setState;

const saveKey = "komorebi.island.v1";
export const dirty = new Set<number>();
export function invalidate(i: number) {
  const x = i % side,
    y = Math.floor(i / side);
  for (let b = Math.max(0, y - 5); b <= Math.min(side - 1, y + 5); b += 1)
    for (let a = Math.max(0, x - 5); a <= Math.min(side - 1, x + 5); a += 1)
      dirty.add((a >> 5) + (b >> 5) * 6);
}
let messageTimer: number;
export function notify(notice: string) {
  window.clearTimeout(messageTimer);
  update({ notice });
  messageTimer = window.setTimeout(() => update({ notice: "" }), 2200);
}
export function parseWorld(json: string): World {
  const value: World = JSON.parse(json);
  const integer = (x: number, limit: number) =>
    Number.isInteger(x) && x >= 0 && x < limit;
  const terrain = [
    "Grass",
    "Sand",
    "Water",
    "Dirt",
    "Stone",
    "Stepping stones",
    "Gravel",
    "Rice paddy",
  ];
  if (
    value?.version !== 1 ||
    !Array.isArray(value.tiles) ||
    !Array.isArray(value.objects) ||
    value.tiles.length !== side * side ||
    value.tiles.some(
      (t) => !t || !integer(t.z, 5) || !terrain.includes(t.kind),
    ) ||
    value.objects.length > side * side ||
    value.objects.some(
      (o) =>
        !o ||
        !Object.hasOwn(registry, o.id) ||
        registry[o.id].paint ||
        !inside(o.x, o.y) ||
        !Number.isInteger(o.x) ||
        !Number.isInteger(o.y) ||
        !integer(o.v, registry[o.id].variants) ||
        !integer(o.r, registry[o.id].facings) ||
        !integer(o.w, 13) ||
        !integer(o.d, 13) ||
        !integer(o.h, 61) ||
        o.w < 1 ||
        o.d < 1 ||
        o.h < 1,
    )
  )
    throw Error("Invalid island file");
  return value;
}
export function start(study = false) {
  let world: World;
  try {
    const json = !study && localStorage.getItem(saveKey);
    world = json ? parseWorld(json) : createWorld(study);
  } catch {
    world = createWorld(study);
    notify("Could not open the saved island");
  }
  update({
    world,
    zoom:
      window.innerWidth < 1000
        ? 2
        : window.innerWidth >= 2200
          ? 5
          : window.innerWidth >= 1720
            ? 4
            : 3,
    undo: [],
    redo: [],
    selected: null,
  });
  let timer = 0,
    pending = false;
  function save() {
    if (!pending || study) return;
    try {
      localStorage.setItem(saveKey, JSON.stringify(state().world));
      pending = false;
    } catch {
      notify("Storage full. Export your island to save it.");
    }
  }
  const unsubscribe = useIsland.subscribe((next, prev) => {
    if (next.revision === prev.revision) return;
    clearTimeout(timer);
    pending = true;
    timer = window.setTimeout(save, 400);
  });
  window.addEventListener("pagehide", save);
  return () => {
    save();
    clearTimeout(timer);
    unsubscribe();
    window.removeEventListener("pagehide", save);
  };
}
export function commit(command: Command) {
  command.apply(true);
  update((s) => ({
    undo: [...s.undo, command],
    redo: [],
    revision: s.revision + 1,
  }));
}
export function historyStep(redo = false) {
  const s = state(),
    from = redo ? s.redo : s.undo,
    to = redo ? s.undo : s.redo,
    command = from.at(-1);
  if (!command) return;
  command.apply(redo);
  update({
    [redo ? "redo" : "undo"]: from.slice(0, -1),
    [redo ? "undo" : "redo"]: [...to, command],
    revision: s.revision + 1,
    selected: null,
  });
}
export function replaceWorld(next: World) {
  const prev = state().world;
  commit({
    apply: (forward) =>
      update({
        world: forward ? next : prev,
        selected: null,
        panel: null,
        item: null,
        erase: false,
      }),
  });
}
export function changeProp(prev: Prop | null, next: Prop | null) {
  const { world } = state();
  const pos = prev ? world.objects.indexOf(prev) : world.objects.length;
  if (pos < 0) return;
  commit({
    apply(forward) {
      const remove = forward ? prev : next,
        insert = forward ? next : prev;
      world.objects.splice(pos, remove ? 1 : 0, ...(insert ? [insert] : []));
      update({ selected: prev && next ? insert : null });
    },
  });
}
export function commitStroke(changes: Map<number, [Tile, Tile]>) {
  if (!changes.size) return;
  const { world } = state();
  commit({
    apply(forward) {
      changes.forEach((pair, i) => {
        world.tiles[i] = pair[forward ? 1 : 0];
        invalidate(i);
      });
    },
  });
}
export function cancel() {
  update({ panel: null, item: null, erase: false, selected: null });
}
export function cycle(rotation: boolean) {
  const { selected, item, variant, rotation: r } = state();
  const id = selected?.id ?? item;
  if (!id) return;
  const def = registry[id];
  if (selected) {
    const next = rotation
      ? { ...selected, r: (selected.r + 1) % def.facings }
      : { ...selected, v: (selected.v + 1) % def.variants };
    if (valid(state().world, next, selected)) changeProp(selected, next);
    else notify("This design needs more space");
  } else if (rotation) update({ rotation: (r + 1) % def.facings });
  else update({ variant: (variant + 1) % def.variants });
}
