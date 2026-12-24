import {
  Container,
  TilingSprite,
  Application,
  RenderTexture,
  Sprite,
  Texture,
  TextureSource,
} from "pixi.js";
import { Atlas } from "./atlas";
import { canvas, loadSheets } from "./art";
import { C, colors, hash } from "./palette";
import { bakeBank, ground, type Bank } from "./world";
import { project, registry, trees } from "./items";
import { dirty, state, update, notify } from "./store";

import { editor } from "./edit";
import { cloudMap, life, type Actor } from "./life";
import { soundscape } from "./audio";
import { makeFilter } from "./filter";
export function mount(host: HTMLElement) {
  let cancelled = false,
    stop: (() => void) | undefined;
  const init = async () => {
    await loadSheets();
    if (cancelled) return;
    const app = new Application();
    TextureSource.defaultOptions.scaleMode = "nearest";
    await app.init({
      preference: ["webgpu", "webgl"],
      autoStart: false,
      antialias: false,
      roundPixels: true,
      resolution: 1,
      preserveDrawingBuffer: true,
    });
    if (cancelled) {
      app.destroy(true, { children: true });
      return;
    }
    host.replaceChildren(app.canvas);
    stop = run(app, host);
  };
  const timer = setTimeout(() => void init(), 0);
  return () => {
    clearTimeout(timer);
    cancelled = true;
    stop?.();
  };
}
function run(app: Application, host: HTMLElement) {
  const events = new AbortController(),
    signal = events.signal;
  const masks = new WeakMap<object, () => Uint8ClampedArray>();
  const atlas = new Atlas(),
    banks = new Map<number, Bank>();
  const camera = { x: 0, y: -4 };
  const worldCanvas = canvas(2, 2),
    ctx = worldCanvas.getContext("2d")!;
  const source = Texture.from(worldCanvas);
  source.dynamic = true;
  const layer = new Sprite(source);
  const grade = makeFilter();
  layer.filters = [grade.filter];
  const composite = new Container();
  const clouds = Texture.from(cloudMap());
  const shade = new TilingSprite({ texture: clouds, width: 2, height: 2 });
  shade.blendMode = "multiply";
  composite.addChild(layer, shade);
  const target = RenderTexture.create({
    width: 2,
    height: 2,
    dynamic: true,
    scaleMode: "nearest",
  });
  const view = new Sprite(target);
  app.stage.addChild(view);
  let lastZoom = 0,
    lastTime = "",
    lastSeason = "",
    lastWorld = state().world;
  const resize = (capture = false) => {
    const { clientWidth: w, clientHeight: h } = host;
    app.renderer.resize(w, h);
    lastZoom = state().zoom;
    worldCanvas.width = capture ? 768 : Math.ceil(w / lastZoom) + 2;
    worldCanvas.height = capture ? 432 : Math.ceil(h / lastZoom) + 2;
    source.source.resize(worldCanvas.width, worldCanvas.height);
    source.update();
    target.resize(worldCanvas.width, worldCanvas.height);
    shade.width = worldCanvas.width;
    shade.height = worldCanvas.height;
    view.scale.set(lastZoom);
    ctx.imageSmoothingEnabled = false;
  };
  const observer = new ResizeObserver(() => resize());
  observer.observe(host);
  resize();
  const surface = app.canvas;
  surface.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      update({
        zoom: Math.max(2, Math.min(5, state().zoom - Math.sign(e.deltaY))),
      });
    },
    { signal, passive: false },
  );
  const audio = soundscape(signal),
    living = life(ctx),
    pops = new WeakMap<object, number>();
  const edit = editor(surface, camera, signal, (p) => {
    audio(p ? "place" : "erase");
    if (p) {
      const at = ground(state().world, p.x, p.y);
      living.dust(at.x, at.y);
      pops.set(p, performance.now());
    }
  });
  let photo = false,
    poster = false;
  window.addEventListener(
    "poster",
    () => {
      photo = true;
      poster = true;
    },
    { signal },
  );
  window.addEventListener("photo", () => (photo = true), { signal });
  const tuning = { wind: 1, clouds: 1, sort: false };
  if (
    process.env.NODE_ENV === "development" &&
    location.search.includes("tune")
  ) {
    void import("tweakpane").then(({ Pane }) => {
      if (signal.aborted) return;
      const pane = new Pane({ title: "Island tuning" });
      pane.addBinding(tuning, "wind", { min: 0, max: 3 });
      pane.addBinding(tuning, "clouds", { min: 0, max: 1 });
      pane.addBinding(tuning, "sort");
      signal.addEventListener("abort", () => pane.dispose());
    });
  }
  function tick() {
    const { world, zoom, season, time, weather: choice, selected } = state();
    if (!world.tiles.length) return;
    const seconds = performance.now() / 1000;
    const weather =
      choice === "Auto"
        ? (
            [
              "Clear",
              "Windy",
              season === "Winter" ? "Snow" : "Rain",
              "Clear",
            ] as const
          )[Math.floor(seconds / 42) % 4]
        : choice;
    for (const key of dirty) banks.delete(key);
    dirty.clear();
    if (zoom !== lastZoom || poster) resize(poster);
    if (lastTime !== time + season + weather) {
      grade.change(time, season, weather === "Snow");
      lastTime = time + season + weather;
    }
    if (lastSeason !== season || world !== lastWorld) {
      banks.clear();
      lastWorld = world;
      lastSeason = season;
    }
    const width = worldCanvas.width,
      height = worldCanvas.height;
    const left = Math.floor(camera.x) - Math.floor(width / 2),
      top = Math.floor(camera.y) - Math.floor(height / 2);
    view.position.set(
      Math.round(surface.width / 2 - (camera.x - left) * zoom),
      Math.round(surface.height / 2 - (camera.y - top) * zoom),
    );
    grade.phase.set([left, top, Math.floor(performance.now() / 180) * 0.44, 0]);
    shade.tilePosition.set(
      Math.floor(seconds * 4) - left,
      Math.floor(seconds * 1.25) - top,
    );
    shade.alpha = tuning.clouds;
    ctx.setTransform(1, 0, 0, 1, -left, -top);
    ctx.fillStyle = colors[C.sea[0]];
    ctx.fillRect(left, top, width, height);
    const visible = (x: number, y: number, w = 0, h = 0) =>
      x + w >= left &&
      y + h >= top &&
      x - w < left + width &&
      y - h < top + height;
    const active: Bank[] = [];
    for (let sum = 0; sum <= 10; sum++)
      for (let i = 0; i <= 5; i++) {
        const j = sum - i;
        if (j < 0 || j > 5) continue;
        const pos = project(i * 32, j * 32);
        if (!visible(pos.x, pos.y + 105, 258, 156)) continue;
        const key = i + j * 6;
        if (!banks.has(key))
          banks.set(key, bakeBank(world, i * 32, j * 32, season === "Autumn"));
        const bank = banks.get(key)!;
        ctx.drawImage(bank.el, bank.x, bank.y);
        active.push(bank);
      }
    const wind = (x: number, y: number) =>
      tuning.wind *
      (weather === "Windy" ? 1.45 : 1) *
      (Math.sin(seconds * 2.7 - x * 0.033 - y * 0.025) +
        Math.sin(seconds * 1.7 - x * 0.017));
    for (const bank of active) {
      for (const [x, y] of bank.blades)
        if (visible(x, y, 4, 4)) {
          const dx = Math.round(wind(x, y));
          ctx.fillStyle = colors[C.grass[1]];
          ctx.fillRect(x, y, 3, 1);
          ctx.fillRect(x + 1, y - 1, 1, 1);
          ctx.fillStyle = colors[C.grass[5]];
          ctx.fillRect(x + 1 + dx, y - 3, 1, 2);
          ctx.fillRect(x - 1, y - 2, 1, 1);
        }
      for (const [x, y] of bank.foam)
        if (visible(x, y, 4, 4)) {
          const f = Math.floor(seconds * 3 + x * 0.04 + y * 0.1) % 6;
          ctx.fillStyle = colors[C.sea[7]];
          ctx.fillRect(x, y + Math.round(Math.sin(f * 1.047)), 3, 1);
        }
      for (const [x, y] of bank.waves)
        if (visible(x, y, 8, 4)) {
          const f = Math.sin(seconds * 2 + hash(x, y) * 30);
          if (f > 0.1) {
            ctx.fillStyle = colors[C.sea[f > 0.97 ? 6 : 3]];
            ctx.fillRect(x + Math.round(f * 2), y, Math.round(f * 5), 1);
          }
        }
    }
    const objects = world.objects.filter((p) => {
      const pos = project(p.x, p.y);
      return visible(pos.x, pos.y, 112, 185);
    });
    const actors: Actor[] = [];
    living.frame(
      seconds,
      actors,
      visible,
      objects,
      edit.cursor,
      weather,
      left,
      top,
    );
    const ghost = photo ? null : edit.preview();
    edit.hits.length = edit.handles.length = 0;
    if (ghost) objects.push(ghost);
    for (const p of objects) {
      if (p === edit.dragged && ghost) continue;
      const { x, y } = ground(world, p.x, p.y);
      const frames = registry[p.id].frames;
      const frame =
        trees.includes(p.id) || p.id === "Banner"
          ? Math.max(
              0,
              Math.min(frames - 1, Math.floor(((wind(x, y) + 2) * frames) / 4)),
            )
          : Math.floor(seconds * 5) % frames;
      const age = performance.now() - (pops.get(p) ?? -1000);
      const pop = age < 180 ? [2, 4, 2, 1][Math.floor(age / 45)] : 0;
      const clip = atlas.get(p, frame, season, time, pop);
      const depth = project(p.x, p.y).y + 2 * (p.w + p.d);
      actors.push({
        depth,
        draw: () => {
          if (p === ghost) {
            edit.ghost(ctx, p, (c) => atlas.draw(c, clip, x, y));
            return;
          }
          atlas.draw(ctx, clip, x, y);
          if (!masks.has(clip)) {
            let pixels: Uint8ClampedArray;
            masks.set(
              clip,
              () =>
                (pixels ??= clip.page
                  .getContext("2d", { willReadFrequently: true })!
                  .getImageData(clip.x, clip.y, clip.w, clip.h).data),
            );
          }
          edit.hits.push({
            p,
            x: x - clip.ax,
            y: y - clip.ay,
            w: clip.w,
            h: clip.h,
            mask: masks.get(clip)!,
          });
          if (!photo && (tuning.sort || state().debug)) {
            ctx.fillStyle = colors[C.roof[0]];
            ctx.fillRect(x - 9, y - 8, 20, 10);
            ctx.fillStyle = colors[C.glow[1]];
            ctx.font = "8px monospace";
            ctx.fillText(String(depth), x - 8, y);
          }
        },
      });
    }
    actors.sort((a, b) => a.depth - b.depth);
    for (const actor of actors) actor.draw();
    if (!photo && selected && !ghost) edit.outline(ctx, selected, true, true);
    source.source.update();
    app.renderer.render({ container: composite, target, clear: true });
    if (!poster) app.render();
    if (photo) {
      photo = false;
      const a = document.createElement("a");
      let image = surface;
      if (poster) {
        const art = app.renderer.extract.canvas(target) as HTMLCanvasElement;
        image = canvas(3840, 2160);
        const print = image.getContext("2d")!;
        print.imageSmoothingEnabled = false;
        print.drawImage(art, 0, 0, image.width, image.height);
        poster = false;
        resize();
      }
      image.toBlob((blob) => {
        if (!blob) {
          notify("Snapshot unavailable");
          return;
        }
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = "Komorebi-" + season + "-" + time + ".png";
        a.click();
        notify("Snapshot saved");
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      });
    }
  }
  app.ticker.maxFPS = 60;
  app.ticker.add(tick);
  app.ticker.remove(app.render, app);
  app.ticker.start();
  return () => {
    events.abort();
    observer.disconnect();
    app.ticker.remove(tick);
    composite.destroy({ children: true });
    clouds.destroy(true);
    source.destroy(true);
    grade.destroy();
    app.destroy(true, { children: true });
    target.destroy(true);
  };
}
