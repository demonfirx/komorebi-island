import sheets from "./sprites.json";
export type Sheet = {
  src: string;
  anchor: [number, number];
  footprint: [number, number];
  frames: number;
};
export const overrides: Partial<Record<Item, Sheet>> = sheets;
export const groups = {
  Nature: [
    "Sakura",
    "Maple",
    "Pine",
    "Cedar",
    "Bamboo",
    "Bush",
    "Flowers",
    "Rocks",
    "Rice paddy",
  ],
  Houses: ["House", "Kura", "Watermill", "Shrine", "Torii"],
  Decor: [
    "Stone lantern",
    "Bench",
    "Well",
    "Fence",
    "Bridge",
    "Banner",
    "Statue",
  ],
  Lights: ["Paper lantern", "Lantern string", "Torch", "Garden light"],
  Paths: ["Dirt", "Stone", "Gravel", "Stepping stones"],
  Terrain: ["Raise", "Lower", "Flatten", "Water", "Sand", "Grass"],
} as const;
export type Category = keyof typeof groups;
export type Item = (typeof groups)[Category][number];
export type Size = { w: number; d: number; h: number };
export type Prop = Size & {
  id: Item;
  x: number;
  y: number;
  v: number;
  r: number;
};
export const keys = Object.values(groups).flat() as Item[];
export const trees: Item[] = ["Sakura", "Maple", "Pine", "Cedar", "Bamboo"];
export const houses: Item[] = ["House", "Kura", "Watermill", "Shrine"];
export function definition(id: Item) {
  const group = (Object.keys(groups) as Category[]).find((k) =>
    (groups[k] as readonly string[]).includes(id),
  )!;
  const building = houses.includes(id);
  const long = ["Bridge", "Torii", "Fence", "Bench", "Lantern string"].includes(
    id,
  );
  const paint = group === "Terrain" || group === "Paths" || id === "Rice paddy";
  const size = building
    ? { w: id === "Shrine" ? 6 : 5, d: 4, h: id === "Shrine" ? 26 : 21 }
    : { w: long ? 4 : 1, d: id === "Bridge" ? 2 : 1, h: 1 };
  const sheet = overrides[id];
  if (sheet) {
    size.w = sheet.footprint[0];
    size.d = sheet.footprint[1];
  }
  return {
    key: id,
    group,
    paint,
    anchor: sheet?.anchor ?? "ground-center",
    size,
    variants: paint ? 1 : 3,
    facings: building ? 4 : paint ? 1 : 2,
    axes: building ? (["w", "d", "h"] as const) : long ? (["w"] as const) : [],
    frames:
      sheet?.frames ??
      (id === "Watermill"
        ? 8
        : trees.includes(id) ||
            ["Banner", "Torch", "Lantern string", "Flowers"].includes(id)
          ? 4
          : 1),
  };
}
export const registry = Object.fromEntries(
  keys.map((k) => [k, definition(k)]),
) as Record<Item, ReturnType<typeof definition>>;
export const prop = (id: Item, x = 96, y = 96, v = 0, r = 0): Prop => ({
  id,
  x,
  y,
  v,
  r,
  ...registry[id].size,
});
export function footprint(p: Prop) {
  return p.r % 2 ? { w: p.d, d: p.w } : { w: p.w, d: p.d };
}
export function cells(p: Prop) {
  const { w, d } = footprint(p);
  return Array.from({ length: w * d }, (_, i) => [
    p.x + (i % w) - Math.floor(w / 2),
    p.y + Math.floor(i / w) - Math.floor(d / 2),
  ]);
}
export function project(x: number, y: number) {
  return { x: 8 * (x - y), y: 4 * (x + y - 192) };
}
export function inverse(x: number, y: number) {
  return {
    x: Math.round(96 + y / 8 + x / 16),
    y: Math.round(96 + y / 8 - x / 16),
  };
}
