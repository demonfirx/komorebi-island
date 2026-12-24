import {
  C,
  random,
  colors,
  rgb,
  bayer,
  lit,
  type Season,
  type Time,
} from "./palette";
import { houses, overrides, registry, trees, type Prop } from "./items";
type Point = [number, number];
export type Frame = { canvas: HTMLCanvasElement; ax: number; ay: number };
export function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}
const W = 320,
  H = 256,
  X = 148,
  Y = 194;
export class Pen {
  data = new Uint8Array(W * H);
  dot(x: number, y: number, c: number) {
    x = Math.round(x) + X;
    y = Math.round(y) + Y;
    if (x >= 0 && x < W && y >= 0 && y < H) this.data[x + y * W] = c + 1;
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.dot(x + i, y + j, c);
  }
  line(x: number, y: number, u: number, v: number, c: number, thick = 1) {
    const n = Math.max(Math.abs(u - x), Math.abs(v - y), 1);
    for (let i = 0; i <= n; i++)
      this.rect(x + ((u - x) * i) / n, y + ((v - y) * i) / n, 1, thick, c);
  }
  poly(points: Point[], c: number) {
    const rows = points.map((p) => Math.round(p[1]));
    for (let y = Math.min(...rows); y <= Math.max(...rows); y++) {
      const hits: number[] = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1))
          hits.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1));
      });
      hits.sort((a, b) => a - b);
      for (let i = 1; i < hits.length; i += 2)
        this.rect(
          Math.ceil(hits[i - 1]),
          y,
          Math.floor(hits[i]) - Math.ceil(hits[i - 1]) + 1,
          1,
          c,
        );
    }
    points.forEach(([x, y], i) =>
      this.line(x, y, ...points[(i + 1) % points.length], c),
    );
  }
  oval(x: number, y: number, w: number, h: number, c: number, density = 16) {
    for (let j = -h; j <= h; j++) {
      const span = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)));
      for (let i = -span; i <= span; i++)
        if (bayer[(i & 3) + 4 * (j & 3)] < density) this.dot(x + i, y + j, c);
    }
  }
  box(x: number, y: number, a: number, b: number, h: number, r: number[]) {
    const l = x - a,
      u = x + b,
      j = y - a / 2,
      k = y - b / 2;
    this.poly(
      [
        [x, y],
        [l, j],
        [l, j - h],
        [x, y - h],
      ],
      r[2],
    );
    this.poly(
      [
        [x, y],
        [u, k],
        [u, k - h],
        [x, y - h],
      ],
      r[1],
    );
    this.poly(
      [
        [x, y - h],
        [l, j - h],
        [l + b, j - h - b / 2],
        [u, k - h],
      ],
      r[3],
    );
    this.line(l, j, x, y, r[0]);
    this.line(x, y, u, k, r[0]);
    this.line(l, j - h, x, y - h, r[4]);
  }
  shadow(w: number, h: number) {
    this.oval(w * 0.42, 1, w, h, C.grass[0], 7);
    this.oval(
      1,
      0,
      Math.max(2, w * 0.52),
      Math.max(1, Math.round(h / 2)),
      C.leaf[0],
      13,
    );
  }
  finish(mirror = false, pop = 0): Frame {
    const buf = this.data;
    let left = W,
      top = H,
      right = 0,
      bottom = 0;
    for (let i = 0; i < buf.length; i++)
      if (buf[i]) {
        const x = i % W,
          y = Math.floor(i / W);
        if (
          !buf[i - 1] &&
          !buf[i + 1] &&
          !buf[i - W] &&
          !buf[i + W] &&
          !buf[i - W - 1] &&
          !buf[i - W + 1] &&
          !buf[i + W - 1] &&
          !buf[i + W + 1]
        ) {
          buf[i] = 0;
          continue;
        }
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    const w = right - left + 1,
      h = bottom - top + 1;
    const el = canvas(w, h + pop),
      ctx = el.getContext("2d")!;
    for (let y = 0; y < h + pop; y++) {
      const row = top + Math.floor((y * h) / (h + pop));
      for (let x = 0; x < w; x++) {
        const c = buf[row * W + left + x];
        if (c) {
          ctx.fillStyle = colors[c - 1];
          ctx.fillRect(mirror ? w - 1 - x : x, y, 1, 1);
        }
      }
    }
    return { canvas: el, ax: mirror ? right - X : X - left, ay: Y - top + pop };
  }
}
function crown(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number[],
  rand: () => number,
  shade = 0,
) {
  // A union of irregular small boughs, with stepped highlights on their upper shoulders.
  const lobes = Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.4,
      dist = Math.sqrt(i / 14);
    return [
      Math.round(x + Math.cos(a) * w * dist * 0.79),
      Math.round(y + Math.sin(a) * h * dist * 0.8),
      Math.round(w * (0.31 + rand() * 0.24)),
      Math.round(h * (0.38 + rand() * 0.27)),
    ];
  });
  for (const [u, v, a, b] of lobes) p.oval(u, v + 1, a + 1, b + 1, r[0]);
  lobes.sort((a, b) => b[1] - a[1] + (b[0] - a[0]) * 0.3);
  for (const [u, v, a, b] of lobes) {
    const n = Math.max(
      1,
      Math.min(
        r.length - 3,
        Math.round(2.7 + (x - u) / w + (y - v) / h + rand() * 1.4 - shade),
      ),
    );
    p.oval(u, v, a, b, r[n - 1]);
    p.oval(u - 1, v - 1, a - 1, Math.max(1, b - 1), r[n]);
    for (let i = 0; i < a; i++) {
      const dx = Math.round((rand() - 0.63) * a * 1.45),
        dy = Math.round((rand() - 0.72) * b * 1.3);
      const c =
        r[
          Math.min(r.length - 1, n + (dy <= 0 ? 1 : 0) + (rand() > 0.8 ? 1 : 0))
        ];
      p.rect(u + dx, v + dy, 2 + Math.floor(rand() * 3), 1, c);
      p.rect(u + dx + 1, v + dy - 1, 2, 1, c);
    }
  }
}
function tree(p: Pen, o: Prop, f: number, s: Season, rand: () => number) {
  const { id, v } = o,
    sway = [-1, 0, 1, 0][f % 4],
    b = C.bark;
  const r =
    s === "Autumn"
      ? C.maple
      : s === "Spring" && id === "Sakura"
        ? C.pink
        : C.leaf;
  if (id === "Bamboo") {
    p.shadow(15, 4);
    for (let i = 0; i < 8; i++) {
      const x = i * 3 - 11,
        y = -22 - Math.floor(rand() * 24);
      p.line(x, 0, x + sway, y, C.leaf[0], 2);
      p.line(x - 1, 0, x + sway - 1, y, C.leaf[4]);
      for (let k = y; k < -6; k += 6) {
        p.rect(x - 1, k, 3, 1, C.leaf[2]);
        for (let j = 0; j < 5; j++)
          p.line(
            x,
            k,
            x + (rand() - 0.5) * 18 + sway,
            k - rand() * 6,
            C.leaf[2 + (j % 4)],
            2,
          );
      }
    }
    return;
  }
  if (id === "Bush") {
    p.shadow(12, 4);
    crown(p, 0, -6, 10 + v, 6, r, rand);
    return;
  }
  const pine = id === "Pine" || id === "Cedar",
    ht = 34 + v * 5 + (id === "Cedar" ? 14 : 0);
  p.shadow(pine ? 14 : 24, 6);
  p.line(-6, 0, 1, -4, b[0], 2);
  p.line(6, 1, 0, -4, b[1], 2);
  for (let j = -3; j <= 3; j++)
    p.line(j, 0, j - 2, -ht, b[j === -3 ? 0 : j < -1 ? 3 : j < 1 ? 2 : 0]);
  for (let n = 0; n < 6; n++)
    p.rect(-2 + rand() * 4, -rand() * 16, 1, 3 + rand() * 4, b[n % 2 ? 1 : 2]);
  if (pine) {
    const tiers = id === "Cedar" ? 7 : 5;
    for (let i = 0; i < tiers; i++) {
      const y = -10 - (i * (ht - 6)) / (tiers - 1),
        a = (id === "Pine" ? 18 : 12) * (1 - i / tiers) + 2;
      const lean = ((sway - 1) * i) / tiers;
      p.poly(
        [
          [-a + lean, y - 1],
          [lean, y - 15],
          [a + lean, y - 1],
          [lean, y + 3],
        ],
        C.leaf[0],
      );
      for (let j = 0; j < 10; j++) {
        const side = j % 2 ? 1 : -1,
          dx = side * (0.8 - (j >> 1) * 0.15) * a,
          dy = y - j * 0.64 + rand() * 2;
        const shade = side < 0 ? 3 : 1;
        p.line(lean, dy - 6, lean + dx, dy, C.leaf[1], 5);
        for (let u = 0; u <= 6; u++) {
          const xx = lean + dx * (0.1 + u * 0.17),
            yy = dy - 6 + u;
          p.line(xx, yy, xx + side * 3, yy + 3, C.leaf[shade], 3);
          p.rect(xx, yy, 3, 1, C.leaf[shade + 1]);
          if (rand() > 0.56) p.rect(xx - 1, yy - 1, 2, 1, C.leaf[shade + 2]);
        }
      }
      for (let n = 0; n < 38; n++) {
        const dx = rand() * a * 1.86 - a,
          dy = Math.abs(dx / a) * 6 - 8 + rand() * 5;
        const u = lean + dx,
          k = y + dy,
          level = dx < 0 ? 3 : 2;
        p.rect(u, k, 3, 2, C.leaf[level - 1]);
        p.rect(u - 1, k - 1, 2, 2, C.leaf[level]);
        if (n % 3 === 0) p.rect(u - 1, k - 2, 2, 1, C.leaf[level + 1]);
      }
    }
    return;
  }
  const branches = [
    [13, -ht + 7, 11, 7],
    [-17, -ht + 8, 10, 7],
    [1, -ht, 14, 9],
    [17, -ht - 3, 9, 8],
    [-12, -ht - 4, 13, 8],
    [-1, -ht - 12, 13, 8],
    [3, -ht + 6, 10, 6],
  ];
  for (const [x, y] of branches) {
    for (let i = -1; i <= 1; i++) {
      p.line(i - 1, -12, x * 0.65 + i, y + 8, b[i < 0 ? 2 : 0], 2);
      p.line(x * 0.65 + i, y + 8, x + i + sway, y - 3, b[1], 2);
    }
    p.line(x * 0.65, y + 8, x - 7, y - 1, b[1]);
  }
  if (s === "Winter") {
    for (const [x, y] of branches) {
      p.line(x, y, x + 6 + sway, y - 7, b[1]);
      p.line(x, y, x - 6, y - 5, b[1]);
      p.line(x - 6, y - 6, x - 2, y - 3, C.paper[3], 2);
    }
    return;
  }
  for (const [i, [x, y, w, h]] of branches.entries()) {
    const xx = x + sway + Math.floor(rand() * 7) - 3,
      yy = y + Math.floor(rand() * 7) - 3;
    const radius = w + v;
    crown(p, xx, yy, radius, h, r, rand, i < 2 ? 1 : 0);
    for (let j = 0; j < 23; j++) {
      const theta = rand() * Math.PI * 2;
      const u = xx + Math.cos(theta) * (radius + rand() * 3),
        k = yy + Math.sin(theta) * (h + rand() * 3);
      const light = Math.cos(theta) + Math.sin(theta) < -0.3;
      const tone = light ? 4 : 1;
      p.rect(u, k, 3, 2, r[tone]);
      p.rect(u + 1, k - 1, 2, 2, r[tone + 1]);
      if (rand() > 0.62) p.rect(u + 2, k + 2, 2, 1, r[tone + 1]);
    }
    for (let j = 0; j < 9; j++) {
      const u = xx + rand() * radius * 1.55 - radius,
        k = yy + rand() * h - h;
      p.rect(u, k, 3, 1, r[5]);
      p.rect(u + 1, k - 1, 1, 3, r[6]);
      p.dot(u + 2, k + 1, r[4]);
    }
  }
  if (s === "Spring" && id === "Sakura") {
    for (let j = 0; j < 20; j++) {
      const u = rand() * 46 - 20,
        k = rand() * 9 - 5;
      p.rect(u, k, 2, 1, C.pink[4]);
      if (j % 3 === 0) p.dot(u + 1, k - 1, C.pink[6]);
    }
  }
}
function lamp(p: Pen, x: number, y: number, on: boolean) {
  if (on) {
    p.oval(x, y, 10, 10, C.glow[0], 3);
    p.oval(x, y, 6, 6, C.glow[1], 6);
  }
  p.rect(x - 1, y - 5, 3, 11, C.bark[0]);
  p.oval(x, y, 3, 4, C.red[0]);
  p.oval(x, y, 3, 3, on ? C.glow[0] : C.red[2]);
  p.rect(x - 2, y - 2, 3, 5, on ? C.glow[2] : C.red[4]);
  p.rect(x - 1, y + 5, 2, 2, C.red[2]);
}
function roof(
  p: Pen,
  x: number,
  y: number,
  a: number,
  b: number,
  rise: number,
  shrine: boolean,
  tiles: number[],
) {
  const gold = shrine ? C.glow : C.bark;
  // Each row retreats away from the viewer, with flared corners and alternating tile ribs.
  const apex = b / 2,
    ridge = y - rise - apex / 2;
  p.poly(
    [
      [x, y],
      [x + b, y - b / 2],
      [x + apex, ridge],
    ],
    C.bark[0],
  );
  for (let j = 0; j <= b; j++) {
    const v = Math.abs(j - apex) / apex;
    const yy = y - j / 2 - rise * (1 - v) ** 1.5;
    p.line(x + j, yy, x + j, y - j / 2, shrine ? C.red[1] : C.bark[1]);
    if (j % 5 < 3) p.line(x + j, yy + 2, x + j, y - j / 2, C.paper[1]);
    p.rect(x + j, yy, 1, 4, tiles[0]);
    p.rect(x + j, yy, 1, 2, tiles[3]);
  }
  for (let i = 0; i <= a; i++) {
    const uplift = Math.round(
      (shrine ? 6 : 3) * Math.max(0, 1 - Math.min(i, a - i) / 13) ** 2,
    );
    const yy = y - i / 2 - uplift;
    p.rect(x - i, yy, 1, 6, tiles[0]);
    p.rect(x - i, yy + 2, 1, 1, shrine ? C.red[3] : C.bark[3]);
    p.rect(x - i, yy, 1, 2, tiles[i % 3 === 0 ? 4 : 2]);
    for (let j = 1; j <= rise + apex / 2; j++) {
      const t = j / (rise + apex / 2),
        dx = Math.round(apex * t ** 0.72);
      const xx = x - i + dx,
        sy = yy - j + uplift * t;
      const idx = i % 4 === 0 ? 4 : i % 4 === 1 ? 1 : j % 5 === 0 ? 2 : 3;
      p.rect(xx, sy, 1, 3, tiles[idx]);
    }
  }
  for (let i = -4; i <= a + 4; i++) {
    const yy = ridge - i / 2 - (i < 0 || i > a ? 2 : 0);
    p.rect(x + apex - i, yy - 3, 1, 5, tiles[0]);
    p.rect(x + apex - i, yy - 3, 1, 2, tiles[4]);
    if (i === -4 || i === a + 4 || i === 0 || i === a)
      p.rect(x + apex - i, yy - 5, 2, 6, gold[1]);
  }
  if (shrine)
    for (const [u, v] of [
      [x, y - 6],
      [x - a, y - a / 2 - 6],
      [x + b, y - b / 2 - 5],
    ]) {
      p.rect(u - 1, v - 2, 3, 5, C.red[1]);
      p.rect(u - 1, v - 3, 3, 3, gold[1]);
    }
}
function building(p: Pen, o: Prop, f: number, on: boolean) {
  const shrine = o.id === "Shrine",
    kura = o.id === "Kura",
    back = o.r > 1;
  const a = o.w * 8,
    b = o.d * 8,
    x = (a - b) / 2,
    y = (a + b) / 4,
    h = o.h;
  const wood = shrine ? C.red : C.bark;
  p.shadow((a + b) / 2 + 6, Math.floor(y * 0.8));
  p.box(x, y, a, b, 6, C.rock);
  p.box(x, y - 6, a, b, h, wood);
  for (const side of [-1, 1]) {
    const width = side < 0 ? a : b;
    for (let j = 1; j < width; j++) {
      const xx = x + j * side,
        yy = y - 7 - j / 2,
        beam = j % 12 < 2 || j >= width - 2;
      const door = !back && side < 0 && Math.abs(j - a / 2) < 6;
      const wall = beam
        ? wood[side < 0 ? 3 : 1]
        : kura
          ? C.paper[side < 0 ? 2 : 0]
          : wood[side < 0 ? 2 : 1];
      p.rect(xx, yy - h, 1, h, wall);
      if (!beam && j > 2 && !door) {
        const pane = on ? C.glow[1] : C.paper[side < 0 ? 2 : 0];
        p.rect(xx, yy - h + 5, 1, h - 9, j % 3 === 0 ? wood[0] : pane);
        for (let k = 6; k < h - 4; k += 4) p.dot(xx, yy - k, wood[0]);
      }
      if (door) {
        p.rect(xx, yy - h + 3, 1, h - 3, j % 5 === 0 ? wood[2] : wood[0]);
        if (j % 5 === 2) p.rect(xx, yy - 8, 1, 2, C.glow[1]);
      }
      p.rect(xx, yy - h, 1, 4, wood[0]);
      p.rect(xx, yy - h + 3, 1, 2, wood[3]);
      p.rect(xx, yy - 2, 1, 2, wood[0]);
      p.rect(xx, yy, 1, 2, wood[3]);
    }
  }
  if (!back)
    for (let i = 0; i < 5; i++) {
      const sx = x - a / 2 + 9 - i * 2,
        sy = y - a / 4 + 4 + i;
      p.box(sx, sy, 18, 3, 6 - i, C.rock);
      p.line(sx - 18, sy - 15 + i, sx, sy - 6 + i, C.rock[2]);
      p.line(sx - 18, sy - 16 + i, sx, sy - 7 + i, C.rock[4]);
    }
  if (kura) {
    for (let i = 2; i < b; i++) {
      p.rect(x + i, y - i / 2 - h - 4, 1, h - 5, C.paper[1]);
      p.rect(x + i, y - i / 2 - 11, 1, 4, C.roof[i % 3 ? 2 : 1]);
    }
    for (let j = 8; j < b - 2; j += 13) {
      p.rect(x + j - 3, y - j / 2 - h, 6, 6, C.roof[1]);
      p.rect(x + j - 1, y - j / 2 - h, 1, 6, C.rock[3]);
    }
  }
  if (shrine) {
    for (let i = 0; i <= a; i += 6) {
      const xx = x - i - 3,
        yy = y - i / 2 - 4;
      p.rect(xx - 1, yy - 8, 3, 9, wood[1]);
      p.rect(xx - 1, yy - 9, 3, 2, C.glow[1]);
      if (i < a / 2 - 8 || i >= a / 2 + 8)
        p.line(xx, yy - 6, xx - 6, yy - 9, wood[3], 2);
    }
  }
  const tiles = o.v === 1 ? C.soil : o.v === 2 ? C.leaf : C.roof;
  roof(p, x, y - h - 2, a + 12, b + 12, shrine ? 19 : 15, shrine, tiles);
  if (shrine) {
    const g = x + b / 2 + 6,
      gy = y - h - 13;
    p.poly(
      [
        [g - 13, gy + 8],
        [g, gy - 15],
        [g + 13, gy - 5],
      ],
      C.red[0],
    );
    p.poly(
      [
        [g - 10, gy + 5],
        [g, gy - 12],
        [g + 10, gy - 5],
      ],
      C.paper[2],
    );
    for (let i = -6; i < 7; i += 3)
      p.line(g + i, gy - 10 + Math.abs(i), g + i, gy - i / 2, C.red[2], 2);
    p.line(g - 14, gy + 7, g + 14, gy - 7, C.red[3], 2);
    p.line(g - 14, gy + 9, g + 14, gy - 5, C.red[0], 2);
    p.oval(g, gy - 5, 4, 4, C.red[0]);
    p.oval(g, gy - 5, 3, 3, C.glow[1]);
    p.rect(g - 1, gy - 6, 3, 3, C.red[2]);
  }
  if (shrine && !back) {
    const cx = x - a / 2 - 8,
      cy = y - a / 4 - h + 1;
    roof(p, cx + 13, cy, 26, 14, 8, true, C.roof);
    for (const i of [9, a - 8]) lamp(p, x - i - 3, y - i / 2 - h + 5, on);
    for (let i = 0; i <= 18; i++) {
      const u = cx + 6 - i,
        v = cy + 6 - i / 2 + 2 * Math.sin((i / 18) * Math.PI);
      p.rect(u, v, 1, 2, C.paper[0]);
      if (i % 5 === 2) {
        p.rect(u, v + 2, 2, 2, C.paper[3]);
        p.rect(u - 1, v + 4, 2, 2, C.paper[3]);
      }
    }
    p.rect(cx - 6, cy - 10, 6, 9, C.glow[1]);
    p.rect(cx - 5, cy - 9, 4, 7, C.roof[1]);
    p.rect(cx - 4, cy - 8, 1, 5, C.paper[2]);
  }
  if (back) {
    for (let i = 4; i < a; i += 6)
      p.rect(x - i, y - i / 2 - h - 1, 2, h - 5, wood[1]);
  }
  if (o.id === "Watermill") {
    const u = x + b / 2 + 4,
      v = y - b / 4 - 8;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 16; i++) {
        const t = ((i + f / 8) * Math.PI) / 8,
          xx = Math.cos(t) * 13,
          yy = Math.sin(t) * 16 - xx * 0.5;
        const next = t + Math.PI / 8,
          nx = Math.cos(next) * 13,
          ny = Math.sin(next) * 16 - nx * 0.5;
        if (!j) {
          p.line(u, v, u + xx, v + yy, C.bark[0], 3);
          p.line(u, v, u + xx, v + yy, C.bark[3]);
          continue;
        }
        p.line(u + xx, v + yy, u + nx, v + ny, C.bark[0], 4);
        p.line(u + xx, v + yy, u + nx, v + ny, C.bark[3], 2);
        p.rect(u + xx - 2, v + yy - 2, 5, 4, C.bark[1]);
        p.rect(u + xx - 2, v + yy - 2, 5, 1, C.bark[4]);
      }
    p.oval(u, v, 4, 4, C.bark[0]);
    p.oval(u - 1, v - 1, 2, 2, C.bark[4]);
  }
}
function gate(p: Pen, o: Prop) {
  const span = o.w * 4,
    r = o.v === 2 ? C.bark : o.v === 1 ? C.soil : C.red;
  p.line(-span, -span / 2, span, span / 2, C.soil[3], 2);
  for (const x of [-span, span]) {
    const y = x / 2;
    p.box(x, y, 5, 5, 4, C.rock);
    p.rect(x - 3, y - 34, 6, 31, r[0]);
    p.rect(x - 3, y - 34, 4, 29, r[2]);
    p.rect(x - 3, y - 34, 2, 29, r[3]);
    p.rect(x - 3, y - 8, 6, 6, C.roof[0]);
    p.rect(x - 4, y - 33, 8, 3, r[1]);
  }
  for (let x = -span - 9; x <= span + 9; x++) {
    const y =
      x / 2 - 35 - Math.round(Math.max(0, Math.abs(x) - span) ** 2 / 22);
    p.rect(x, y, 1, 7, r[1]);
    p.rect(x, y + 3, 1, 2, r[3]);
    p.rect(x, y - 1, 1, 4, C.roof[0]);
    p.dot(x, y - 1, C.roof[3]);
    if (Math.abs(x) < span + 6) {
      p.rect(x, x / 2 - 25, 1, 4, r[0]);
      p.rect(x, x / 2 - 25, 1, 2, r[3]);
    }
    if (Math.abs(x) < span) {
      const cord = x / 2 - 18 - (x / span) ** 2 * 3;
      p.dot(x, cord, C.paper[0]);
      if (x % 6 === 0) p.rect(x, cord, 2, 4, C.paper[3]);
    }
  }
  p.rect(-3, -32, 7, 10, C.paper[0]);
  p.rect(-2, -31, 5, 8, C.roof[0]);
  p.rect(0, -30, 1, 5, C.glow[1]);
}
function detail(p: Pen, o: Prop, f: number, on: boolean, rand: () => number) {
  const { id, v } = o,
    r = C.rock,
    b = v === 2 ? C.red : v === 1 ? C.soil : C.bark,
    a = o.w * 4;
  if (id !== "Torii" && id !== "Bridge" && id !== "Lantern string")
    p.shadow(Math.max(6, a), 3);
  if (id === "Flowers") {
    for (let i = 0; i < 14; i++) {
      const x = Math.round(rand() * 16) - 8,
        y = Math.round(rand() * 7) - 4;
      p.line(x, y, x + (f % 2), y - 4, C.leaf[1]);
      p.oval(
        x + (f % 2),
        y - 4,
        1,
        1,
        [C.paper[3], C.pink[3], C.glow[1]][(i + v) % 3],
      );
      p.dot(x + (f % 2), y - 4, C.maple[3]);
    }
  } else if (id === "Rocks") {
    for (let j = 0; j < 3; j++) {
      const x = rand() * 12 - 6,
        y = rand() * 4 - 2,
        w = 3 + Math.floor(rand() * 6);
      p.oval(x, y - 2, w, 4, r[0]);
      p.oval(x, y - 3, w - 1, 4, r[1]);
      p.oval(x - 2, y - 5, w - 2, 3, r[2]);
      p.rect(x - 3, y - 7, 4, 2, r[3]);
      p.line(x - 4, y - 3, x - 1, y - 1, r[1]);
      p.rect(x + 1, y - 6, 3, 2, C.grass[1]);
      p.rect(x, y - 7, 3, 2, C.grass[3]);
    }
  } else if (id === "Torii") gate(p, o);
  else if (id === "Bridge" || id === "Bench" || id === "Fence") {
    const bridge = id === "Bridge",
      fence = id === "Fence",
      width = bridge ? 8 : 4;
    const rail = bridge && v === 0 ? C.red : b;
    {
      for (let j = -a; j <= a; j++) {
        const y =
          j / 2 - (bridge ? Math.round(5 * (1 - (j / a) ** 2)) : fence ? 1 : 4);
        if (!fence) {
          p.line(j - width, y + width / 2, j + width, y - width / 2, b[0], 4);
          p.line(
            j - width,
            y + width / 2,
            j + width,
            y - width / 2,
            b[j % 4 === 0 ? 1 : 3],
            2,
          );
        }
        if (!bridge && j % 6 === 0) p.rect(j, y, 2, 5, b[1]);
      }
    }
    for (const s of [-1, 1])
      for (let j = -a; j <= a; j++) {
        const x = j + width * s,
          y =
            j / 2 -
            (width * s) / 2 -
            (bridge ? Math.round(5 * (1 - (j / a) ** 2)) : fence ? 1 : 4);
        if (!bridge && s < 0) continue;
        p.rect(x, y - 7, 1, 3, rail[1]);
        p.dot(x, y - 7, rail[3]);
        if ((j + a) % 8 === 0) {
          p.rect(x - 1, y - 10, 3, 11, rail[1]);
          p.rect(x - 1, y - 10, 1, 10, rail[3]);
          p.rect(x - 1, y - 11, 3, 2, bridge ? C.glow[1] : b[4]);
        }
      }
  } else if (id === "Well") {
    p.box(0, 4, 11, 11, 7, r);
    p.oval(0, -8, 7, 3, C.sea[0]);
    p.rect(-8, -22, 2, 16, b[1]);
    p.rect(7, -22, 2, 16, b[1]);
    roof(p, 0, -15, 14, 14, 6, false, C.soil);
  } else if (id === "Statue") {
    p.box(0, 4, 8, 8, 4, r);
    p.oval(0, -9, 6, 8, r[0]);
    p.oval(-1, -10, 5, 8, r[2]);
    p.rect(-5, -14, 10, 6, C.red[2]);
    p.oval(0, -17, 7, 6, r[1]);
    p.oval(-1, -18, 6, 5, r[3]);
    p.rect(-5, -18, 2, 1, r[0]);
    p.rect(0, -18, 2, 1, r[0]);
  } else if (id === "Stone lantern" || id === "Garden light") {
    const h = (id === "Garden light" ? 8 : 16) + v * 2;
    p.box(0, 2, 5, 5, 3, r);
    p.rect(-2, -h, 5, h - 2, r[1]);
    p.rect(-2, -h, 2, h - 2, r[3]);
    p.box(0, -h + 3, 5, 5, 6, r);
    p.rect(-4, -h - 4, 3, 4, on ? C.glow[2] : C.paper[1]);
    p.rect(1, -h - 4, 3, 4, on ? C.glow[1] : r[0]);
    p.box(0, -h - 3, 7, 7, 2, r);
    p.box(0, -h - 7, 4, 4, 2, r);
    p.oval(0, -h - 12, 2, 2, r[1]);
    if (on) p.oval(0, -h, 10, 9, C.glow[1], 3);
  } else if (id === "Lantern string") {
    for (const j of [-a, a]) p.rect(j, j / 2 - 21, 2, 21, b[1]);
    for (let j = -a; j <= a; j++) {
      const y = j / 2 - 19 - 4 * (j / a) ** 2;
      p.dot(j, y, b[0]);
      if (j % 9 === 0) lamp(p, j, y + 5 + (f % 2), on);
    }
  } else {
    p.rect(-1, -24, 3, 24, b[0]);
    p.rect(-1, -24, 1, 23, b[3]);
    if (id === "Torch") {
      p.oval(0, -24, 3, 5, C.red[2]);
      p.oval(f % 2, -26, 2, 4 + (f % 3), C.glow[1]);
      p.rect(0, -27, 2, 4, C.glow[2]);
    } else if (id === "Banner") {
      p.line(-2, -24, 12, -24, b[0]);
      for (let i = 0; i < 18; i++) {
        const x = 2 + Math.round(Math.sin(f * 1.57 + i / 6));
        p.rect(x, i - 23, 10, 1, [C.red, C.roof, C.leaf][v][2]);
        p.dot(x, i - 23, C.paper[1]);
        if (i > 3 && i < 12) p.rect(x + 4, i - 23, 2, 1, C.paper[2]);
      }
    } else {
      p.rect(-2, -24, 12, 2, b[1]);
      lamp(p, 7, -17, on);
    }
  }
}
const custom = new Map<string, Frame[]>();
export async function loadSheets() {
  await Promise.all(
    Object.entries(overrides).map(async ([key, sheet]) => {
      if (custom.has(key)) return;
      const image = new Image();
      image.src = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/" + sheet.src;
      await image.decode();
      const w = image.width / sheet.frames,
        h = image.height;
      if (!Number.isInteger(w) || w > 256 || h > 256)
        throw Error("Invalid sprite strip " + key);
      custom.set(
        key,
        Array.from({ length: sheet.frames }, (_, i) => {
          const el = canvas(w, h),
            ctx = el.getContext("2d")!;
          ctx.drawImage(image, i * w, 0, w, h, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h);
          for (let k = 0; k < data.data.length; k += 4) {
            if (data.data[k + 3] < 128) {
              data.data[k + 3] = 0;
              continue;
            }
            const distance = (c: number[]) =>
              c.reduce((d, value, j) => d + (value - data.data[k + j]) ** 2, 0);
            const closest = rgb.reduce((a, c) =>
              distance(a) < distance(c) ? a : c,
            );
            data.data.set([...closest, 255], k);
          }
          ctx.putImageData(data, 0, 0);
          return { canvas: el, ax: sheet.anchor[0], ay: sheet.anchor[1] };
        }),
      );
    }),
  );
}
export function bake(o: Prop, f: number, s: Season, t: Time, pop = 0) {
  const customFrames = custom.get(o.id);
  if (customFrames) return customFrames[f % customFrames.length];
  const p = new Pen(),
    rand = random(1235 + o.v * 159),
    on = lit(t);
  if (trees.includes(o.id) || o.id === "Bush") tree(p, o, f, s, rand);
  else if (houses.includes(o.id)) building(p, o, f, on);
  else if (registry[o.id].paint) {
    const r =
      o.id === "Water"
        ? C.sea
        : o.id === "Sand"
          ? C.sand
          : o.id === "Dirt"
            ? C.soil
            : o.id === "Rice paddy" || registry[o.id].group === "Terrain"
              ? C.grass
              : C.rock;
    p.box(0, 7, 14, 14, o.id === "Raise" ? 10 : 3, r);
    if (o.id === "Rice paddy")
      for (let i = -6; i <= 6; i += 4) p.line(i - 4, -3, i, -9, C.leaf[3], 3);
    if (o.id === "Stepping stones" || o.id === "Gravel")
      for (let i = 0; i < 8; i++)
        p.oval(
          rand() * 12 - 6,
          rand() * 6 - 6,
          o.id === "Gravel" ? 1 : 3,
          1,
          C.rock[4],
        );
    if (o.id === "Lower" || o.id === "Raise" || o.id === "Flatten") {
      const y = o.id === "Raise" ? -13 : -6;
      p.rect(-5, y, 11, 2, C.paper[3]);
      if (o.id === "Raise") p.rect(-1, y - 4, 2, 10, C.paper[3]);
      if (o.id === "Flatten") p.rect(-5, y + 4, 11, 2, C.paper[3]);
    }
  } else detail(p, o, f, on, rand);
  return p.finish(!!(o.r % 2), pop);
}
