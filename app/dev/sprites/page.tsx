"use client";
import { useState, useEffect, useRef } from "react";
import { keys, prop, registry, type Item } from "../../../game/items";
import {
  grade,
  rgb,
  seasons,
  times,
  type Time,
  type Season,
  bayer,
} from "../../../game/palette";
import { bake, loadSheets } from "../../../game/art";
function Sheet({ id, s, t }: { id: Item; s: Season; t: Time }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!,
      def = registry[id];
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) {
          el.replaceChildren();
          return;
        }
        const palette = grade(t, s, false);
        const fragment = document.createDocumentFragment();
        for (let v = 0; v < def.variants; v++)
          for (let r = 0; r < def.facings; r++)
            for (let f = 0; f < def.frames; f++) {
              const { canvas } = bake(prop(id, 0, 0, v, r), f, s, t);
              const context = canvas.getContext("2d")!,
                image = context.getImageData(0, 0, canvas.width, canvas.height);
              for (let i = 0; i < image.data.length; i += 4)
                if (image.data[i + 3]) {
                  const idx = rgb.findIndex((a) => a[0] === image.data[i]),
                    x = (i / 4) % canvas.width,
                    y = Math.floor(i / 4 / canvas.width);
                  image.data.set(palette[idx][bayer[(x & 3) + (y & 3) * 4]], i);
                }
              context.putImageData(image, 0, 0);
              const card = document.createElement("figure");
              for (let i = 0; i < 2; i++) {
                const copy = document.createElement("canvas");
                copy.width = canvas.width + 8;
                copy.height = canvas.height + 8;
                const ctx = copy.getContext("2d")!;
                if (i) {
                  ctx.fillStyle = "rgb(" + palette[3][15].join(",") + ")";
                  ctx.fillRect(0, 0, copy.width, copy.height);
                }
                ctx.drawImage(canvas, 4, 4);
                copy.style.width = copy.width * 4 + "px";
                copy.style.height = copy.height * 4 + "px";
                card.append(copy);
              }
              const label = document.createElement("figcaption");
              label.textContent =
                "Design " +
                (v + 1) +
                " · Facing " +
                (r + 1) +
                " · Frame " +
                (f + 1);
              card.append(label);
              fragment.append(card);
            }
        el.replaceChildren(fragment);
      },
      { rootMargin: "450px" },
    );
    let alive = true;
    void loadSheets().then(() => {
      if (alive) observer.observe(el);
    });
    return () => {
      alive = false;
      observer.disconnect();
      el.replaceChildren();
    };
  }, [id, s, t]);
  return (
    <section>
      <h2>{id}</h2>
      <div ref={root} className="sheet" />
    </section>
  );
}
export default function Sprites() {
  const [s, S] = useState<Season>("Spring"),
    [t, T] = useState<Time>("Noon"),
    [item, I] = useState("All");
  return (
    <main className="gallery">
      <header>
        <a href="../../">← Island</a>
        <h1>Sprite study · 4×</h1>
        <select
          aria-label="Season"
          value={s}
          onChange={(e) => S(e.target.value as Season)}
        >
          {seasons.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Time"
          value={t}
          onChange={(e) => T(e.target.value as Time)}
        >
          {times.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Sprite"
          value={item}
          onChange={(e) => I(e.target.value)}
        >
          {["All", ...keys].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </header>
      {keys
        .filter((id) => item === "All" || item === id)
        .map((id) => (
          <Sheet key={id} id={id} s={s} t={t} />
        ))}
    </main>
  );
}
