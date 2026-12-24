import { C, colors, hash, random, lit, bayer } from "./palette";
import { canvas, Pen } from "./art";
import { ground, pick, tile, type World } from "./world";
import { trees, type Prop } from "./items";
import { state, type Weather } from "./store";
type Point = { x: number; y: number };
export type Actor = { depth: number; draw: () => void };
const wrap = (v: number, n: number) => ((v % n) + n) % n;
const round = Math.round;
export function cloudMap() {
  const el = canvas(768, 512),
    ctx = el.getContext("2d")!;
  const image = ctx.createImageData(el.width, el.height);
  function field(x: number, y: number, k: number) {
    const u = (x * k) / 768,
      v = (y * k) / 512,
      i = Math.floor(u),
      j = Math.floor(v);
    const a = (1 - Math.cos((u - i) * Math.PI)) / 2,
      b = (1 - Math.cos((v - j) * Math.PI)) / 2;
    return (
      ((1 - a) * hash(i, j) + a * hash((i + 1) % k, j)) * (1 - b) +
      b * ((1 - a) * hash(i, (j + 1) % k) + a * hash((i + 1) % k, (j + 1) % k))
    );
  }
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 768; x++) {
      const n =
        field(x, y, 5) * 0.72 + field(x, y, 10) * 0.21 + field(x, y, 20) * 0.07;
      const shade = Math.min(
        6,
        Math.max(
          0,
          Math.floor((n - 0.43) * 16 + bayer[(x & 3) + (y & 3) * 4] / 16),
        ),
      );
      image.data.set(
        [255 - shade * 10, 255 - shade * 7, 255 - shade * 3, 255],
        (y * 768 + x) * 4,
      );
    }
  ctx.putImageData(image, 0, 0);
  return el;
}
function koi() {
  return Array.from({ length: 16 }, (_, i) => {
    const p = new Pen(),
      a = (i * Math.PI) / 8;
    const mark = (x: number, y: number, c: number, w = 1) => {
      const u = x * Math.cos(a) - y * Math.sin(a),
        v = (x * Math.sin(a) + y * Math.cos(a)) * 0.74;
      p.rect(u, v, w, 2, c);
    };
    for (let x = -4; x <= 3; x++) {
      for (let y = -1; y <= 1; y++)
        mark(
          x,
          y,
          x === -2 || x === 1 || (x === 2 && y < 1) ? C.red[3] : C.paper[3],
          2,
        );
    }
    mark(-5, 1, C.sand[3], 2);
    mark(-5, -1, C.paper[2], 2);
    mark(4, 0, C.red[3], 2);
    mark(3, -1, C.bark[0]);
    mark(0, -2, C.sand[2]);
    mark(0, 2, C.sand[2]);
    return p.finish();
  });
}
export function life(ctx: CanvasRenderingContext2D) {
  const rand = random(3204),
    fishFrames = koi();
  const fish = Array.from({ length: 9 }, (_, i) => ({
    x: 101 + rand() * 104 - 52,
    y: 36 + rand() * 45 - 22,
    heading: i * 2,
    goal: i,
  }));
  const flock = Array.from({ length: 8 }, (_, i) => ({
    x: -200 + rand() * 100,
    y: -80 + rand() * 55,
    vx: 14,
    vy: rand() * 5,
    perch: i % 3 === 0,
    until: 4 + i,
  }));
  const pool = Array.from({ length: 260 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    t: 0,
    kind: "",
    speed: 0,
    drift: 0,
  }));
  let next = 0,
    last = 0,
    now = 0,
    world: World;
  function spawn(kind: string, x: number, y: number, z: number) {
    const a = pool[next++ % pool.length];
    Object.assign(a, {
      kind,
      x,
      y,
      z,
      t: now,
      speed: 10 + rand() * 10,
      drift: rand() * 2 - 1,
    });
  }
  function dust(x: number, y: number) {
    for (let i = 0; i < 9; i++) spawn("dust", x, y, 4 + rand() * 5);
  }
  function dot(x: number, y: number, c: number, w = 1, h = 1) {
    ctx.fillStyle = colors[c];
    ctx.fillRect(round(x), round(y), w, h);
  }
  function ripple(x: number, y: number, size: number) {
    const u = round(size);
    dot(x - u, y, C.sea[4], 2);
    dot(x + u, y, C.sea[4], 2);
    dot(x - u / 2, y + 2, C.sea[5], u);
    dot(x - u / 2, y - 2, C.sea[3], u);
  }
  function water(x: number, y: number) {
    const at = pick(world, x, y);
    return tile(world, at.x, at.y).pond;
  }
  function pond(dt: number) {
    // Broken reflected silhouettes follow the pond's upper bank.
    for (let i = 0; i < 92; i++) {
      const x = 40 + hash(i, 91) * 121;
      const bank = 33 - 43 * Math.sqrt(Math.max(0, 1 - ((x - 102) / 85) ** 2));
      const y = bank + hash(i, 43) * 16;
      if (!water(x, y)) continue;
      const wobble = round(Math.sin(y * 1.6 + now * 1.4) * 2);
      const reflection =
        lit(state().time) && i % 6 === 0
          ? C.glow[0]
          : i % 3
            ? C.sea[1]
            : C.sea[3];
      dot(x + wobble, y, reflection, 2 + round(hash(i, 7) * 6));
    }
    for (let i = 0; i < 60; i++) {
      const x = 44 + hash(i, 32) * 118,
        y = 5 + hash(i, 29) * 56;
      if (!water(x, y) || Math.sin(now * 1.9 + i) < 0.47) continue;
      const span = 2 + Math.floor(hash(i, 8) * 6);
      dot(x + Math.cos(now + i) * 3, y, C.sea[2], span);
      if (i % 6 === 0) dot(x + span, y - 2, C.sea[5], 3);
    }
    for (const f of fish) {
      if (rand() < dt * 0.45) f.goal += rand() * 3 - 1.5;
      if (Math.hypot((f.x - 100) / 61, (f.y - 35) / 31) > 1)
        f.goal = Math.atan2(35 - f.y, 100 - f.x);
      f.heading += Math.sin(f.goal - f.heading) * dt * 2;
      f.x += Math.cos(f.heading) * dt * 8;
      f.y += Math.sin(f.heading) * dt * 6;
      if (!water(f.x, f.y)) continue;
      const clip =
        fishFrames[
          wrap(round((f.heading * 8) / Math.PI + Math.sin(now * 5) * 0.5), 16)
        ];
      const x = round(f.x),
        y = round(f.y);
      dot(x + 2, y + 3, C.sea[0], 5);
      ctx.drawImage(clip.canvas, x - clip.ax, y - clip.ay);
      for (let i = -5; i < 6; i += 4) dot(x + i, y + 1, C.sea[3], 2);
    }
    for (const [x, y] of [
      [55, 23],
      [46, 33],
      [125, 61],
      [147, 52],
      [104, 6],
      [160, 31],
      [80, 57],
    ]) {
      if (!water(x, y)) continue;
      ripple(x, y + 2, 7 + Math.sin(now + x) * 2);
      dot(x - 5, y - 1, C.leaf[1], 10, 4);
      dot(x - 4, y - 2, C.leaf[4], 8, 4);
      dot(x - 2, y - 2, C.grass[4], 4);
      dot(x, y, C.sea[2], 5);
      dot(x - 7, y + 2, C.grass[2], 5, 2);
      if (x % 2) {
        dot(x - 2, y - 4, C.pink[3], 5, 3);
        dot(x - 1, y - 5, C.pink[6], 3, 3);
        dot(x, y - 3, C.glow[1], 2);
      }
    }
    for (const [x, y] of [
      [35, 34],
      [73, 3],
      [168, 22],
      [152, 63],
      [66, 70],
      [176, 39],
      [25, 42],
      [106, 78],
    ]) {
      if (!water(x, y)) continue;
      for (let j = 0; j < 10; j++) {
        const u = x + hash(x, j) * 11 - 5,
          h = 4 + Math.floor(hash(j, y) * 7);
        dot(u, y, C.sea[1], 3);
        for (let k = 1; k < h; k++)
          dot(
            u + Math.sin(now * 2 + x + j) * k * 0.22,
            y - k,
            C.leaf[(j % 3) + 2],
          );
        if (j % 3 === 0)
          dot(
            u + Math.sin(now * 2 + x + j) * h * 0.22,
            y - h - 1,
            C.sand[2],
            2,
            3,
          );
      }
    }
    for (let i = 0; i < 65; i++) {
      const y = wrap(i * 21 + now * 13, 230) - 115;
      const x =
        157 - 1.07 * y - 22 * Math.sin(y / 29) + (hash(i, 2) - 0.5) * 18;
      if (y < 20 && water(x, y - 12)) dot(x, y - 12, C.sea[4], 4);
    }
  }
  function frame(
    time: number,
    actors: Actor[],
    visible: (x: number, y: number, w: number, h: number) => boolean,
    objects: Prop[],
    cursor: Point | null,
    sky: Weather,
    left: number,
    top: number,
  ) {
    const s = state();
    world = s.world;
    const night = lit(s.time);
    const dt = Math.min(0.06, time - last);
    last = time;
    now += dt;
    if (visible(112, 32, 220, 180)) pond(dt);
    const gust = sky === "Windy" ? 2.4 : 1;
    for (const p of objects) {
      const { x, y } = ground(world, p.x, p.y);
      if (
        (p.id === "Shrine" ||
          p.id === "House" ||
          p.id === "Kura" ||
          trees.includes(p.id)) &&
        visible(x, y, 90, 90)
      ) {
        for (let i = 0; i < 46; i++) {
          const u = round(x + hash(i, 3) * 34 - 3),
            v = round(y + hash(i, 5) * 9 - 4);
          if (water(u, v)) continue;
          if (i % 3 === 0) dot(u, v, C.grass[1], 3);
          if (i % 5 === 0) dot(u, v - 1, C.grass[2], 3);
        }
      }
      if (
        trees.includes(p.id) &&
        s.season !== "Winter" &&
        rand() < dt * gust * (p.id === "Sakura" ? 1.7 : 0.18)
      ) {
        spawn(
          p.id === "Sakura" && s.season === "Spring" ? "petal" : "leaf",
          x + rand() * 30 - 15,
          y + rand() * 11,
          35 + rand() * 12,
        );
      }
      if ((p.id === "House" || p.id === "Watermill") && rand() < dt * 1.5)
        spawn("smoke", x - 3, y, p.h + 36);
      if (p.id === "Rocks" && water(x, y))
        ripple(x, y + 3, 10 + Math.sin(now * 2 + x) * 3);
    }
    for (const p of pool) {
      if (!p.kind) continue;
      const age = now - p.t,
        dust = p.kind === "dust",
        smoke = p.kind === "smoke";
      if (smoke || dust) {
        if (age > (dust ? 0.38 : 2.9)) {
          p.kind = "";
          continue;
        }
        p.z += dt * (smoke ? 7 : 9);
        p.x += dt * (dust ? 35 * p.drift : 4 * gust);
      } else {
        p.z -= dt * p.speed * 0.7;
        if (p.z < -6) {
          p.kind = "";
          continue;
        }
        if (p.z > 0)
          p.x += dt * (gust * 6 + Math.sin(age * 3) * 9 + p.drift * 4);
      }
      actors.push({
        depth: p.y + 12,
        draw: () => {
          const y = p.y - Math.max(0, p.z),
            spin = Math.floor(age * 7) % 4;
          if (smoke || dust) {
            const n = dust ? 2 : round(2 + age);
            for (let i = -n; i <= n; i++)
              for (let j = -n; j <= n; j++)
                if (
                  i * i + j * j <= n * n &&
                  (i + j) % 2 === 0 &&
                  hash(i, j) > age * (dust ? 2.4 : 0.31)
                )
                  dot(p.x + i, y + j, smoke ? C.paper[3] : C.sand[3]);
          } else {
            const c =
              p.kind === "petal"
                ? C.pink
                : s.season === "Autumn"
                  ? C.maple
                  : C.grass;
            dot(p.x, y, c[3], spin % 2 ? 1 : 3);
            dot(p.x + (spin === 1 ? 1 : 0), y + 1, c[4], 2);
          }
        },
      });
    }
    for (let i = 0; i < flock.length; i++) {
      const b = flock[i];
      const target =
        i % 2
          ? world.objects.find((o) => o.id === "Shrine")
          : world.objects.find((o) => o.id === "Sakura");
      if (!target) continue;
      const home = ground(world, target.x, target.y);
      home.y -= trees.includes(target.id) ? 48 : target.h + 33;
      if (b.perch) {
        b.x = home.x + (i - 3) * 4;
        b.y = home.y + (i - 3) * 2;
      }
      const near = cursor && Math.hypot(cursor.x - b.x, cursor.y - b.y) < 36;
      if (near || (b.perch && now > b.until)) {
        b.perch = false;
        b.until = now + 9;
        b.vx = b.x < (cursor?.x ?? 0) ? -40 : 40;
        b.vy = -32;
      }
      if (!b.perch) {
        let ax = 0,
          ay = 0;
        for (const n of flock) {
          if (n === b || n.perch) continue;
          const dx = n.x - b.x,
            dy = n.y - b.y,
            d = Math.hypot(dx, dy);
          if (d < 65) {
            ax += (n.vx - b.vx) * 0.12 + dx * 0.07;
            ay += (n.vy - b.vy) * 0.12 + dy * 0.07;
          }
          if (d < 22) {
            ax -= dx * 2;
            ay -= dy * 2;
          }
        }
        const landing = i % 3 === 0 && now > b.until;
        const tx = landing ? home.x : Math.sin(now * 0.13 + i * 0.24) * 313,
          ty = landing ? home.y : Math.cos(now * 0.23 + i * 0.22) * 117 - 48;
        b.vx += dt * ((tx - b.x) * (landing ? 1.4 : 0.15) - b.vx * 0.95 + ax);
        b.vy += dt * ((ty - b.y) * (landing ? 1.4 : 0.15) - b.vy * 0.95 + ay);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (landing && Math.hypot(tx - b.x, ty - b.y) < 9) {
          b.perch = true;
          b.until = now + 7 + rand() * 6;
        }
        dot(b.x + 8, b.y + 38, C.grass[0], 6);
      }
      actors.push({
        depth: b.perch ? home.y + 100 : b.y + 110,
        draw: () => {
          const wing = b.perch
            ? 0
            : round(Math.sin(Math.floor(now * 9 + i) * 1.57) * 2);
          const d = b.vx < 0 ? -1 : 1;
          dot(b.x - 2, b.y, C.roof[1], 5, 2);
          dot(b.x - 2, b.y - 1, C.paper[3], 5, 2);
          dot(b.x + 2 * d, b.y - 2, C.paper[3], 2, 2);
          dot(b.x + 4 * d, b.y - 1, C.sand[2], 2);
          if (!b.perch)
            for (const sign of [-1, 1])
              for (let j = 1; j < 6; j++)
                dot(
                  b.x + sign * j,
                  b.y - 1 - (wing * j) / 3,
                  j === 5 ? C.roof[1] : C.paper[3],
                  1,
                  2,
                );
        },
      });
    }
    for (let i = 0; i < 25; i++) {
      const x = round(hash(i, 31) * 700 - 350 + Math.cos(now * 0.76 + i) * 14),
        y = round(hash(i, 22) * 330 - 165 + Math.sin(now + i) * 6);
      if (night) {
        if (Math.sin(i + now * 2) > 0.12) {
          dot(x - 1, y, C.glow[0], 3);
          dot(x, y - 1, C.glow[2], 1, 2);
        }
      } else {
        dot(x, y, C.bark[0], 1, 2);
        dot(x - 1, y - 1, C.glow[1], 1, 2);
        if (Math.sin(now * 13 + i) > 0) dot(x + 1, y - 1, C.paper[3], 2, 2);
      }
    }
    if (sky === "Snow" || sky === "Rain") {
      const snow = sky === "Snow";
      actors.push({
        depth: 1e5,
        draw: () => {
          for (let i = 0; i < (snow ? 245 : 540); i++) {
            const h = ctx.canvas.height,
              w = ctx.canvas.width;
            const t = wrap(hash(i, 5) * h + now * (snow ? 19 : 184) - top, h);
            const x =
                left +
                wrap(
                  hash(i, 8) * w +
                    now * (snow ? 6 : -53) +
                    Math.sin(now + i) * (snow ? 5 : 0) -
                    left,
                  w,
                ),
              y = top + t;
            if (snow) dot(x, y, C.paper[3], i % 3 ? 1 : 2, 2);
            else if (t < h * 0.95) {
              dot(x, y, C.rock[4], 1, 3);
              dot(x - 1, y + 3, C.roof[5], 1, 3);
            } else {
              dot(x - 2, y, C.paper[3], 2);
              dot(x + 1, y, C.paper[3], 2);
            }
          }
        },
      });
    }
  }
  return { frame, dust };
}
