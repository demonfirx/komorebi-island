import { C, colors, random, hash, bayer } from "./palette";
import { project, inverse, prop, cells, type Item, type Prop } from "./items";
import { canvas } from "./art";

export type Tile = { z: number; kind: Item; pond?: boolean };
export type World = { version: 1; tiles: Tile[]; objects: Prop[] };
export const side = 192,
  step = 12;
export const inside = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < side && y < side;
export const index = (x: number, y: number) => y * side + x;
const ocean: Tile = { z: 0, kind: "Water" };
export const tile = (w: World, x: number, y: number) =>
  inside(x, y) ? w.tiles[index(x, y)] : ocean;
export function ground(w: World, x: number, y: number) {
  const pos = project(x, y);
  return { x: pos.x, y: pos.y - step * tile(w, x, y).z };
}
export function pick(w: World, x: number, y: number) {
  for (let z = 4; z >= 0; z--) {
    const p = inverse(x, y + z * step);
    if (tile(w, p.x, p.y).z === z) return p;
  }
  return inverse(x, y);
}
function noise(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b;
  const s = u * u * (3 - 2 * u),
    t = v * v * (3 - 2 * v);
  return (
    (hash(a, b) * (1 - s) + hash(a + 1, b) * s) * (1 - t) +
    (hash(a, b + 1) * (1 - s) + hash(a + 1, b + 1) * s) * t
  );
}
export function createWorld(study = false): World {
  const world: World = { version: 1, tiles: [], objects: [] },
    rand = random(317);
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const { x, y } = project(i, j);
      const u = x + 55 * (noise(x / 83, y / 63) - 0.5),
        v = y + 29 * (noise(x / 103 + 3, y / 50) - 0.5);
      const beach = study
        ? Math.max(Math.abs(i - 96), Math.abs(j - 96)) -
          10 +
          1.8 * (noise(x / 61, y / 37) - 0.5)
        : Math.max(
            Math.hypot((u + 27) / 2, v + 202) - 393,
            v -
              145 -
              46 * Math.sin(u / 138) +
              65 * Math.sin(u / 62 + 1) * Math.min(1, Math.abs(u) / 490),
          );
      let kind: Item = "Grass",
        z = 1,
        pond = false;
      if (
        beach > (study ? 1 : 13) ||
        Math.max(Math.abs(i - 96), Math.abs(j - 96)) > 92
      ) {
        kind = "Water";
        z = 0;
      } else if (beach > (study ? -1 : -16)) {
        kind = "Sand";
        z = 0;
      } else {
        const ledge = Math.max(
          Math.abs(u + 54) * 0.22 + v - 30,
          Math.abs(u + 42) - 168,
        );
        if (study) z = y < -x * 0.16 + 4 ? 2 : 1;
        else {
          if (ledge < 0 || v < -105) z = 2;
          if (v < -143 + Math.sin(u / 77) * 32) z = 3;
          if (v < -250 + 28 * Math.sin(u / 46)) z = 4;
          const pool =
            Math.hypot((x - 102) / 87, (y - 45) / 47) +
            0.22 * (noise(x / 42, y / 28) - 0.5);
          const stream = Math.abs(x - 157 + 1.07 * y + 22 * Math.sin(y / 29));
          if (
            pool < 1 ||
            (stream < 19 && y < 25) ||
            (Math.abs(x - 109 - (y - 66) * 1.7 - 11 * Math.sin(y / 13)) < 20 &&
              y > 66)
          ) {
            pond = true;
            kind = "Water";
            z = 1;
          } else if (
            ((x > 236 && x < 390 && y < 93 && y > -85) ||
              (x < -200 && x > -390 && y < 0 && y > -124)) &&
            i % 9 !== 0 &&
            j % 8 !== 0
          ) {
            kind = "Rice paddy";
          } else if (
            (Math.abs(x + 66 + Math.min(18, (y + 14) * 0.45)) < 14 &&
              y >= -24) ||
            (Math.abs(y - 65 - 14 * Math.sin(x / 46)) < 9 && x < 25) ||
            (Math.abs(x - 38 + 1.4 * y) < 10 && y < 0)
          )
            kind = "Dirt";
        }
      }
      if (
        !study &&
        Math.abs(x - 109 - (y - 66) * 1.7 - 11 * Math.sin(y / 13)) < 20 &&
        y > 66 &&
        y < 210
      ) {
        kind = "Water";
        pond = true;
        z = beach > -10 ? 0 : 1;
      }
      world.tiles.push({ z, kind, ...(pond ? { pond } : {}) });
    }
  function add(id: Item, x: number, y: number, v = 0, r = 0) {
    const at = inverse(x, y);
    const p = prop(id, at.x, at.y, v, r);
    world.objects.push(p);
    return p;
  }
  if (study) {
    add("Shrine", -16, -16);
    add("Sakura", 49, 0);
    return world;
  }
  add("Shrine", -40, -28).h = 29;
  add("Torii", -80, 49);
  add("Stone lantern", -109, 16);
  add("Stone lantern", -48, 24);
  add("Stone lantern", -8, -4);
  add("Stone lantern", -88, -20);
  add("Banner", -112, -5);
  add("Lantern string", -32, 82, 0, 1).w = 6;
  add("Paper lantern", 198, 74);
  add("Stone lantern", 105, 108);
  add("Statue", -126, -5);
  add("Fence", -171, 53, 1);
  add("Fence", -201, 38, 1);
  add("Garden light", 13, 48);
  add("Garden light", -38, 70);
  add("Bridge", 152, 92, 0, 1).w = 7;
  add("Watermill", 223, -20, 1, 1);
  add("House", -208, -54, 1);
  add("Kura", -256, -92, 0, 1);
  add("House", 98, -104);
  add("House", 345, -140, 1, 1);
  add("House", -400, 10);
  add("Shrine", 240, -300, 0, 1);
  add("Well", -174, 32);
  add("Bench", 10, 91, 1, 1);
  for (const [x, y] of [
    [-133, -32],
    [32, -10],
    [-139, 53],
    [58, 102],
    [146, -44],
    [261, 50],
    [-245, 16],
    [-54, -102],
    [0, -91],
    [-178, -68],
    [90, -45],
    [320, -42],
    [-300, -110],
  ])
    add("Sakura", x, y, Math.floor(rand() * 3));
  for (const [x, y] of [
    [-148, -12],
    [56, -33],
    [113, -71],
    [-203, 16],
    [-162, 64],
    [-96, -69],
    [-106, 94],
    [20, -82],
    [-186, -51],
    [210, 47],
    [-6, 121],
    [210, 98],
  ])
    add("Pine", x, y, 1);
  for (const [x, y] of [
    [-176, -12],
    [-116, -56],
    [33, -66],
    [-219, 40],
  ])
    add("Bamboo", x, y);
  for (const [x, y] of [
    [24, 32],
    [48, 84],
    [96, 93],
    [182, 62],
    [135, -3],
    [72, 4],
    [186, 23],
    [246, 90],
    [-146, 97],
    [-193, 45],
    [-20, 117],
    [-200, 102],
  ])
    add("Rocks", x, y);
  for (const [x, y] of [
    [-155, 10],
    [-110, 36],
    [-35, 36],
    [10, 10],
    [47, -5],
    [76, 93],
    [-147, 83],
    [-60, 97],
    [171, 5],
    [194, 70],
    [224, 34],
    [-214, 16],
    [-37, 110],
    [50, -65],
  ])
    add("Bush", x, y, Math.floor(rand() * 3));
  for (const [x, y] of [
    [-130, 10],
    [-111, 48],
    [-24, 46],
    [3, 18],
    [46, 95],
    [80, 107],
    [-77, 84],
    [-179, 28],
    [-44, 104],
    [157, -19],
    [-105, -13],
    [-52, 12],
    [15, -37],
    [231, 74],
  ])
    add("Flowers", x, y);
  // Foundations keep a constant level across all occupied tiles.
  for (const p of world.objects) {
    if (p.w < 2 || p.id === "Bridge" || p.id === "Lantern string") continue;
    const center = tile(world, p.x, p.y);
    for (const [x, y] of cells(p)) {
      const t = tile(world, x, y);
      if (t.kind !== "Water") t.z = center.z;
    }
  }
  const occupied = new Set(
    world.objects.flatMap((p) => cells(p).map(([x, y]) => index(x, y))),
  );
  for (let n = 0; n < 3600; n++) {
    const i = Math.floor(rand() * side),
      j = Math.floor(rand() * side),
      t = tile(world, i, j),
      { x, y } = project(i, j);
    if (
      t.kind !== "Grass" ||
      occupied.has(index(i, j)) ||
      (Math.abs(x) < 242 && y > -119 && y < 166)
    )
      continue;
    const grove = noise(x / 125, y / 64);
    const id: Item =
      grove > 0.5
        ? (["Pine", "Cedar", "Pine", "Sakura", "Maple", "Bamboo"] as Item[])[
            Math.floor(rand() * 6)
          ]
        : rand() > 0.65
          ? "Bush"
          : rand() > 0.56
            ? "Flowers"
            : "Rocks";
    if (grove < 0.42 && rand() < 0.72) continue;
    world.objects.push(
      prop(id, i, j, Math.floor(rand() * 3), Math.floor(rand() * 2)),
    );
    occupied.add(index(i, j));
  }
  return world;
}
const swatches = colors.map((c) => {
  const n = parseInt(c.slice(1), 16);
  return (0xff000000 | ((n & 255) << 16) | (n & 65280) | (n >> 16)) >>> 0;
});
const material: Item[] = [
  "Grass",
  "Sand",
  "Water",
  "Dirt",
  "Stone",
  "Gravel",
  "Stepping stones",
  "Rice paddy",
];
export type Bank = {
  el: HTMLCanvasElement;
  x: number;
  y: number;
  foam: number[][];
  blades: number[][];
  waves: number[][];
};
// Sample all four corners of each cell in shared world space. Interpolating the
// indicator fields gives continuous marching-squares contours, including saddles.
export function bakeBank(
  world: World,
  cx: number,
  cy: number,
  autumn: boolean,
): Bank {
  const base = project(cx, cy),
    el = canvas(514, 310),
    ctx = el.getContext("2d")!;
  const ox = base.x - 257,
    oy = base.y - 50;
  const img = ctx.createImageData(el.width, el.height),
    pixels = new Uint32Array(img.data.buffer);
  const foam: number[][] = [],
    blades: number[][] = [],
    waves: number[][] = [];
  const weights = new Float32Array(material.length);
  for (let j = cy; j < cy + 32; j++)
    for (let i = cx; i < cx + 32; i++) {
      const corners = [
        tile(world, i, j),
        tile(world, i + 1, j),
        tile(world, i, j + 1),
        tile(world, i + 1, j + 1),
      ];
      const kinds = corners.map((t) => material.indexOf(t.kind)),
        a = project(i, j);
      const flat =
        kinds.every((k) => k === kinds[0]) &&
        corners.every((t) => t.z === corners[0].z);
      const depths = kinds.includes(2)
        ? corners.map((_, k) => {
            let best = 25;
            for (let b = -4; b <= 4; b++)
              for (let c = -4; c <= 4; c++) {
                const dist = c * c + b * b;
                if (
                  dist < best &&
                  tile(world, i + c + (k % 2), j + b + (k >> 1)).kind !==
                    "Water"
                )
                  best = dist;
              }
            return Math.sqrt(best);
          })
        : [];
      for (let v = 0; v < 8; v++)
        for (let u = -8; u <= 8; u++) {
          const s = v / 8 + u / 16,
            t = v / 8 - u / 16;
          if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
          const x = a.x + u,
            y = a.y + v;
          const n = noise(x / 19, y / 10),
            grain = noise(x / 5, y / 3),
            dither = bayer[(x & 3) + (y & 3) * 4] / 16;
          let kind = kinds[0],
            z = corners[0].z,
            edge = 1,
            water = kind === 2 ? 1 : 0;
          if (!flat) {
            const mix = [(1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t];
            weights.fill(0);
            let elevation = 0;
            for (let k = 0; k < 4; k++) {
              weights[kinds[k]] += mix[k];
              elevation += mix[k] * corners[k].z;
            }
            const jitter = (grain - 0.5) * 0.24 + (n - 0.5) * 0.19;
            weights[2] += jitter;
            weights[0] -= jitter;
            for (let k = 0; k < weights.length; k++)
              if (weights[k] > weights[kind]) kind = k;
            z = Math.round(elevation + jitter * 0.52);
            edge = weights[kind];
            water = weights[2];
          }
          const py = y - z * step,
            offset = (py - oy) * el.width + x - ox;
          let c = C.grass[3];
          if (kind === 2) {
            const pool = corners.some((c) => c.pond);
            const depth =
              (depths[0] * (1 - s) + depths[1] * s) * (1 - t) +
              (depths[2] * (1 - s) + depths[3] * s) * t;
            const band = depth + n * 0.72 + grain * 0.39 + dither * 0.23;
            c =
              C.sea[
                pool
                  ? band > 4.7
                    ? 0
                    : band > 3.1
                      ? 1
                      : band > 2.1
                        ? 2
                        : 3
                  : band > 5.1
                    ? 0
                    : band > 4
                      ? 1
                      : band > 3
                        ? 2
                        : band > 2
                          ? 3
                          : 4
              ];
            if (water < 0.87) {
              c = C.sea[pool ? 4 : 5];
              if (water < 0.61) c = C.sea[6];
              if (
                (x & 1) === 0 &&
                water < 0.71 &&
                z === corners.find((c) => c.kind === "Water")?.z
              )
                foam.push([x, py]);
            }
            if (hash(x, y) < 0.0016 && water > 0.85) waves.push([x, py]);
          } else if (kind === 1) {
            c = C.sand[water > 0.2 ? 1 : n + grain * 0.32 > 0.9 ? 3 : 2];
            if (grain > 0.91) c = C.sand[1];
            if (grain < 0.12 && n > 0.58) c = C.sand[4];
          } else if (kind === 0) {
            const shade = n * 0.6 + grain * 0.24 + noise(x / 65, y / 30) * 0.6;
            c = C.grass[shade > 0.95 ? 4 : shade < 0.51 ? 2 : 3];
            if (edge < 0.59) c = C.grass[2];
            if (grain > 0.84 && n > 0.56) c = C.grass[4];
            if (hash(x, y) < 0.006 && edge > 0.7) blades.push([x, py]);
          } else if (kind === 7) {
            const row = (((x + 2 * y) % 12) + 12) % 12,
              stalk = (((x - 2 * y) % 8) + 8) % 8;
            c =
              edge < 0.69
                ? C.soil[2]
                : row < 4
                  ? C.sea[3]
                  : row < 7
                    ? C.grass[1]
                    : autumn
                      ? C.sand[2]
                      : C.grass[4];
            if (stalk < 3 && row > 3 && edge > 0.7)
              c = autumn ? C.sand[1] : C.leaf[3];
            if (row === 3 && stalk > 4) c = C.sea[5];
          } else {
            const q = Math.floor((x + 2 * y) / 10),
              l = Math.floor((x - 2 * y + (q % 2) * 6) / 15);
            const joint =
              (((x + 2 * y) % 10) + 10) % 10 < 2 ||
              (((x - 2 * y + (q % 2) * 6) % 15) + 15) % 15 < 2;
            if (kind === 3) {
              c = C.sand[grain > 0.83 ? 1 : n > 0.35 ? 2 : 1];
              const pathX = -66 - Math.min(18, (y + 14) * 0.45);
              if (
                y < 52 &&
                y > -21 &&
                Math.abs(x - pathX) < 9 + grain * 2 &&
                edge > 0.65
              ) {
                const row = Math.floor((y - x * 0.17) / 5);
                const seam =
                  (y - Math.floor(x * 0.17)) % 5 === 0 ||
                  (x + Math.floor(y * 0.7) + row * 5) % 13 === 0;
                c = seam
                  ? C.rock[2]
                  : hash(row, Math.floor((x + y * 0.7 + row * 5) / 13)) > 0.55
                    ? C.rock[4]
                    : C.rock[3];
              }
            }
            if (kind === 4) c = C.rock[joint ? 1 : hash(q, l) > 0.5 ? 2 : 3];
            if (kind === 5) c = C.rock[grain > 0.64 ? 2 : 3];
            if (kind === 6) c = joint ? C.grass[2] : C.rock[3];
            if (edge < 0.59 && kind === 3) c = C.soil[4];
          }
          // The following ground pixel covers the skirt except at a downward step.
          for (let dy = z * step; dy > 0; dy--) {
            const stratum = noise(x / 7, (py + dy) / 9),
              vein = noise(x / 4, 0);
            const ledge = dy < 3 + vein * 2;
            let layer = ledge
              ? C.grass[dy === 1 ? 2 : 0]
              : dy < 5 + vein * 3
                ? C.soil[1]
                : C.soil[stratum + vein * 0.5 > 1 ? 3 : vein < 0.35 ? 1 : 2];
            if (vein > 0.79 && dy < 5 + vein * 4)
              layer = C.leaf[dy > 6 ? 2 : 3];
            if (!ledge && stratum > 0.82) layer = C.soil[4];
            if (kind === 3 && Math.abs(x + 80) < 19 && y < 70)
              layer = C.rock[dy % 3 === 0 ? 1 : 3];
            if (kind === 2 && z === 1) layer = C.sea[dy % 5 === 0 ? 5 : 3];
            const at = offset + dy * el.width;
            pixels[at] = swatches[layer];
          }
          pixels[offset] = swatches[c];
        }
    }
  ctx.putImageData(img, 0, 0);
  return { el, x: ox, y: oy, foam, blades, waves };
}
export function valid(world: World, p: Prop, skip?: Prop) {
  const slots = cells(p),
    z = tile(world, p.x, p.y).z;
  if (
    slots.some(
      ([x, y]) =>
        !inside(x, y) ||
        (p.id !== "Bridge" &&
          (tile(world, x, y).kind === "Water" || tile(world, x, y).z !== z)),
    )
  )
    return false;
  const occupied = new Set(slots.map(([x, y]) => index(x, y)));
  return !world.objects.some(
    (o) =>
      o !== skip &&
      Math.abs(o.x - p.x) < 12 &&
      Math.abs(o.y - p.y) < 12 &&
      cells(o).some(([x, y]) => occupied.has(index(x, y))),
  );
}
