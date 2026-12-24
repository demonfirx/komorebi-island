import { bake, canvas, type Frame } from "./art";
import { type Prop } from "./items";
import { lit, type Season, type Time } from "./palette";
type Clip = Omit<Frame, "canvas"> & {
  x: number;
  y: number;
  w: number;
  h: number;
  page: HTMLCanvasElement;
};

export class Atlas {
  private clips = new Map<string, Clip>();

  private page = canvas(1024, 1024);
  private left = 0;
  private top = 0;
  private line = 0;

  get(o: Prop, f: number, s: Season, t: Time, pop = 0) {
    const key = [o.id, o.w, o.d, o.h, o.v, o.r, f, s, lit(t), pop].join("/");
    const existing = this.clips.get(key);
    if (existing) return existing;
    const frame = bake(o, f, s, t, pop);
    const { width: w, height: h } = frame.canvas;
    if (this.left + w > 1024) {
      this.top += this.line;
      this.line = 0;
      this.left = 0;
    }
    if (this.top + h > 1024) {
      this.page = canvas(1024, 1024);
      this.top = this.left = this.line = 0;
    }
    this.page
      .getContext("2d", { willReadFrequently: true })!
      .drawImage(frame.canvas, this.left, this.top);
    const clip = {
      page: this.page,
      x: this.left,
      y: this.top,
      w,
      h,
      ax: frame.ax,
      ay: frame.ay,
    };
    this.clips.set(key, clip);
    this.left += w;
    this.line = Math.max(this.line, h);
    return clip;
  }
  draw(ctx: CanvasRenderingContext2D, clip: Clip, x: number, y: number) {
    ctx.drawImage(
      clip.page,
      clip.x,
      clip.y,
      clip.w,
      clip.h,
      Math.round(x) - clip.ax,
      Math.round(y) - clip.ay,
      clip.w,
      clip.h,
    );
  }
}
