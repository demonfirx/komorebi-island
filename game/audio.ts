import { state, useIsland } from "./store";
export function soundscape(signal: AbortSignal) {
  let ctx: AudioContext | undefined;
  let output: GainNode, wind: GainNode, water: GainNode;
  const music = new Audio(
    (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/komorebi.mp3",
  );
  music.loop = true;
  music.volume = 0.27;
  music.preload = "none";
  function noise(c: AudioContext, frequency: number, q: number) {
    const duration = c.sampleRate * 5,
      buffer = c.createBuffer(1, duration, c.sampleRate),
      samples = buffer.getChannelData(0);
    for (let i = 0; i < duration; i++) samples[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(output);
    src.start();
    return gain;
  }
  function refresh() {
    if (!ctx) return;
    const { audio, weather, time } = state();
    output.gain.setTargetAtTime(audio ? 0.4 : 0, ctx.currentTime, 0.06);
    wind.gain.setTargetAtTime(
      weather === "Windy" ? 0.52 : weather === "Rain" ? 0.34 : 0.13,
      ctx.currentTime,
      1,
    );
    water.gain.setTargetAtTime(
      weather === "Rain" ? 0.16 : time === "Night" ? 0.022 : 0.041,
      ctx.currentTime,
      0.4,
    );
    if (audio) void music.play().catch(() => {});
    else music.pause();
  }
  function effect(kind: "bird" | "place" | "erase" | "tap") {
    if (!ctx || !state().audio) return;
    const c = ctx,
      now = c.currentTime,
      osc = c.createOscillator(),
      level = c.createGain();
    const [from, to, duration, volume] = {
      bird: [2100, 3510, 0.16, 0.025],
      place: [270, 83, 0.12, 0.24],
      erase: [190, 63, 0.17, 0.12],
      tap: [590, 270, 0.047, 0.075],
    }[kind];
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + duration);
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(volume, now + 0.009);
    level.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(level).connect(output);
    osc.start();
    osc.stop(now + duration + 0.01);
  }
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      output = ctx.createGain();
      output.connect(ctx.destination);
      wind = noise(ctx, 320, 0.85);
      water = noise(ctx, 1900, 0.6);
      refresh();
    }
    if (ctx.state === "suspended") void ctx.resume();
  }
  const off = useIsland.subscribe((s, old) => {
    if (
      s.audio !== old.audio ||
      s.weather !== old.weather ||
      s.time !== old.time
    ) {
      if (s.audio) unlock();
      refresh();
    }
  });
  window.addEventListener(
    "click",
    (e) => {
      if ((e.target as Element)?.closest("button")) effect("tap");
    },
    { signal },
  );
  const timer = setInterval(() => {
    if (
      state().time !== "Night" &&
      state().weather !== "Rain" &&
      Math.random() > 0.47
    )
      effect("bird");
  }, 3100);
  signal.addEventListener("abort", () => {
    off();
    clearInterval(timer);
    music.pause();
    void ctx?.close();
  });
  return effect;
}
