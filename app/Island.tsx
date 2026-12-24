"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { mount } from "../game/engine";
import {
  cancel,
  changeProp,
  cycle,
  historyStep,
  notify,
  parseWorld,
  replaceWorld,
  start,
  state,
  update,
  useIsland,
  type Mode,
  type Weather,
} from "../game/store";
import {
  groups,
  prop,
  registry,
  trees,
  type Category,
  type Item,
} from "../game/items";
import { seasons, times } from "../game/palette";
import { createWorld } from "../game/world";
import { bake } from "../game/art";
import { Blossom, Icon, type SymbolName } from "./Icons";

function Tool({
  title,
  icon,
  onClick,
  active,
  children,
  disabled = false,
}: {
  title: string;
  icon: SymbolName;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
    >
      <Icon name={icon} />
      {children}
    </button>
  );
}
function thumb(id: Item) {
  const { canvas } = bake(prop(id), 0, state().season, state().time);
  const factor = Math.max(
    1,
    Math.min(4, Math.floor(85 / Math.max(canvas.width, canvas.height))),
  );
  return (
    <img
      alt=""
      src={canvas.toDataURL()}
      width={canvas.width * factor}
      height={canvas.height * factor}
    />
  );
}
function download(url: string, file: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
}
function savePhoto() {
  window.dispatchEvent(new Event("photo"));
}
function Settings() {
  const file = useRef<HTMLInputElement>(null),
    [ask, setAsk] = useState(false);
  return (
    <div className="options">
      <Tool
        title="Save 4K panorama"
        icon="camera"
        onClick={() => window.dispatchEvent(new Event("poster"))}
      >
        Save 4K panorama
      </Tool>
      <Tool
        title="Export island"
        icon="save"
        onClick={() => {
          const url = URL.createObjectURL(
            new Blob([JSON.stringify(state().world)], {
              type: "application/json",
            }),
          );
          download(url, "komorebi.json");
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        }}
      >
        Export island
      </Tool>
      <Tool
        title="Import island"
        icon="load"
        onClick={() => file.current?.click()}
      >
        Import island
      </Tool>
      <input
        type="file"
        hidden
        accept=".json,application/json"
        ref={file}
        onChange={async (e) => {
          const input = e.currentTarget,
            chosen = input.files?.[0];
          if (!chosen) return;
          try {
            replaceWorld(parseWorld(await chosen.text()));
            notify("Island imported");
          } catch {
            notify("Choose a valid Komorebi JSON file");
          }
          input.value = "";
        }}
      />
      {document.fullscreenEnabled && (
        <Tool
          title="Fullscreen"
          icon="expand"
          onClick={() =>
            void (
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            ).catch(() => notify("Fullscreen unavailable"))
          }
        >
          Toggle fullscreen
        </Tool>
      )}
      <Tool
        title={ask ? "Confirm reset" : "Reset island"}
        icon="rotate"
        onClick={() => {
          if (ask) {
            replaceWorld(createWorld());
            window.dispatchEvent(new Event("recenter"));
            notify("Island reset · Undo to restore");
          } else setAsk(true);
        }}
      >
        {ask ? "Confirm reset" : "Reset island"}
      </Tool>
      <a href="dev/sprites/">Sprite gallery ↗</a>
    </div>
  );
}
function climate() {
  const { time, season, weather } = state();
  const options: Weather[] = ["Auto", "Clear", "Windy", "Rain", "Snow"];
  return (
    <div className="climate">
      {(
        [
          ["Time", times, time],
          ["Season", seasons, season],
          ["Weather", options, weather],
        ] as const
      ).map(([key, list, value]) => (
        <div key={key}>
          <strong>{key}</strong>
          <div className="tabs">
            {list.map((v) => (
              <button
                key={v}
                aria-pressed={v === value}
                onClick={() => update({ [key.toLowerCase()]: v })}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
export default function Island() {
  const host = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Category>("Nature");
  const s = useIsland(),
    { zoom, panel, item, selected, erase, brush, season, time, weather } = s;
  const id = item ?? selected?.id,
    paint = item && registry[item].paint;
  const display = (name: Mode) => {
    cancel();
    update({ panel: panel === name ? null : name });
  };
  useEffect(() => {
    const end = start(new URLSearchParams(location.search).has("study"));
    const stop = mount(host.current!);
    return () => {
      stop();
      end();
    };
  }, []);
  return (
    <main className="island">
      <div
        id="world"
        ref={host}
        aria-label="Island garden · drag to pan, scroll to zoom"
      />
      <button
        className="glass plaque"
        onClick={() => display("Climate")}
        aria-label="Island time and weather"
      >
        <Blossom />
        <span>
          <strong>Komorebi Island</strong>
          <small>
            {season}
            <i />
            {time}
            <i />
            {weather}
          </small>
        </span>
      </button>
      <div className="corner">
        <div className="glass zoom">
          <Tool
            title="Zoom out"
            icon="minus"
            disabled={zoom === 2}
            onClick={() => update({ zoom: zoom - 1 })}
          />
          <b>{zoom}×</b>
          <Tool
            title="Zoom in"
            icon="plus"
            disabled={zoom === 5}
            onClick={() => update({ zoom: zoom + 1 })}
          />
        </div>
        <div className="glass">
          <Tool
            title="Center island"
            icon="center"
            onClick={() => window.dispatchEvent(new Event("recenter"))}
          />
        </div>
        <div className="glass">
          <Tool
            title="Settings"
            icon="menu"
            active={panel === "Settings"}
            onClick={() => display("Settings")}
          />
        </div>
      </div>
      <div className="dock">
        {s.notice && (
          <div className="glass hint notice" role="status">
            {s.notice}
          </div>
        )}
        {panel && (
          <section className={"glass panel " + panel}>
            <header>
              <strong>
                {panel === "Build"
                  ? "Build"
                  : panel === "Climate"
                    ? "Time & weather"
                    : "Island settings"}
              </strong>
              <Tool title="Close" icon="close" onClick={cancel} />
            </header>
            {panel === "Build" ? (
              <>
                <div className="tabs">
                  {(Object.keys(groups) as Category[]).map((category) => (
                    <button
                      key={category}
                      aria-pressed={tab === category}
                      onClick={() => setTab(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
                <div className="inventory">
                  {groups[tab].map((id) => (
                    <button
                      key={id}
                      onClick={() =>
                        update({
                          item: id,
                          variant: 0,
                          rotation: 0,
                          panel: null,
                          brush: 1,
                        })
                      }
                    >
                      <span>{thumb(id)}</span>
                      {id}
                    </button>
                  ))}
                </div>
              </>
            ) : panel === "Settings" ? (
              <Settings />
            ) : (
              climate()
            )}
          </section>
        )}
        {(id || erase) && (
          <div className="glass hint">
            <strong>{id ?? "Eraser"}</strong>
            <span className="instruction">
              {selected
                ? "Drag to move · Delete to remove"
                : erase
                  ? "Click to remove"
                  : paint
                    ? "Drag to paint"
                    : "Click to place · R rotate · V another design"}
            </span>
            {item && (paint || trees.includes(item)) && (
              <div className="brush">
                {[1, 3, 5].map((n) => (
                  <button
                    key={n}
                    aria-pressed={brush === n}
                    onClick={() => update({ brush: n })}
                  >
                    {n}×{n}
                  </button>
                ))}
              </div>
            )}
            {id && !paint && (
              <>
                <Tool
                  title="Rotate"
                  icon="rotate"
                  onClick={() => cycle(true)}
                />
                <Tool
                  title="Another design"
                  icon="dice"
                  onClick={() => cycle(false)}
                />
              </>
            )}
            {selected && (
              <Tool
                title="Remove"
                icon="erase"
                onClick={() => changeProp(selected, null)}
              />
            )}
            <Tool title="Cancel" icon="close" onClick={cancel} />
          </div>
        )}
        <nav className="glass toolbar" aria-label="Island tools">
          <Tool
            title="Build"
            icon="build"
            active={panel === "Build" || !!item}
            onClick={() => display("Build")}
          >
            Build
          </Tool>
          <Tool
            title="Time, weather and season"
            icon={time === "Night" ? "moon" : "sun"}
            active={panel === "Climate"}
            onClick={() => display("Climate")}
          />
          <Tool
            title={s.audio ? "Mute music and sounds" : "Play music and sounds"}
            icon={s.audio ? "music" : "mute"}
            active={s.audio}
            onClick={() => update({ audio: !s.audio })}
          />
          <em />
          <Tool
            title="Eraser"
            icon="erase"
            active={erase}
            onClick={() => {
              cancel();
              update({ erase: !erase });
            }}
          />
          <Tool
            title="Undo"
            icon="undo"
            disabled={!s.undo.length}
            onClick={() => historyStep()}
          />
          <Tool
            title="Redo"
            icon="redo"
            disabled={!s.redo.length}
            onClick={() => historyStep(true)}
          />
          <em />
          <Tool title="Screenshot" icon="camera" onClick={savePhoto} />
        </nav>
      </div>
    </main>
  );
}
