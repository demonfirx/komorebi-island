// Each swatch has a distinct red byte, used as the address into the grading LUT.
const ramps = {
  grass: "326654 4b894e 6eaa50 91c354 b6d960 dce981",
  leaf: "193e41 225346 2a7050 40904c 65b849 91d94d d1eb72",
  pink: "733e60 b24f74 e57393 f994aa ffbac6 ffdae0 fff0db",
  maple: "81334b b94738 e35e30 f88b38 fdbd49",
  bark: "422937 613843 855047 b6784f e9ae6d",
  roof: "21283e 343953 494f70 656e8a 8695aa b1c5c9",
  rock: "3d4254 626575 8e9090 b9b5a4 e1dbbe",
  sand: "b98553 dfac68 f5ce87 fce09b fff0b5",
  sea: "205d82 187c95 1da4a5 34bdb0 5ed9c7 92f0d5 c9f7de f8fff0",
  soil: "644042 8b5141 b46b44 d48953 edab5e",
  red: "73283c a02e36 d53832 f45935 ff9050",
  paper: "e3b680 f7dda0 fff3ce fffdeb",
  glow: "ffab31 ffdb53 fff986",
};
export type Season = "Spring" | "Summer" | "Autumn" | "Winter";
export type Time = "Dawn" | "Noon" | "Dusk" | "Night";
export const seasons: Season[] = ["Spring", "Summer", "Autumn", "Winter"];
export const times: Time[] = ["Dawn", "Noon", "Dusk", "Night"];
export const colors: string[] = [];
export const rgb: number[][] = [];
const used = new Set<number>();
function ramp(values: string) {
  return values.split(" ").map((hex) => {
    const n = parseInt(hex, 16);
    let r = n >> 16;
    while (used.has(r)) r--;
    used.add(r);
    rgb.push([r, (n >> 8) & 255, n & 255]);
    return (
      colors.push("#" + r.toString(16).padStart(2, "0") + hex.slice(2)) - 1
    );
  });
}
export const C = Object.fromEntries(
  Object.entries(ramps).map(([key, v]) => [key, ramp(v)]),
) as Record<keyof typeof ramps, number[]>;
export const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const lit = (time: Time) => time === "Night" || time === "Dusk";
export function grade(time: Time, season: Season, snow: boolean) {
  const seasonTint = {
    Spring: [0, 0, 0],
    Summer: [2, 4, -7],
    Autumn: [13, -8, -14],
    Winter: [-7, 2, 14],
  }[season];
  const matrix = {
    Dawn: [0.97, 0.84, 0.84, 15, 9, 16],
    Noon: [1, 1, 1, 0, 0, 0],
    Dusk: [0.95, 0.68, 0.69, 17, 4, 18],
    Night: [0.31, 0.39, 0.6, 3, 6, 28],
  }[time];
  // Four grades of the same indexed palette preserve material separation in low light.
  const variants = rgb.map((base, i) => {
    const snowy =
      (snow || season === "Winter") &&
      ((C.grass.includes(i) && i >= C.grass[2]) ||
        C.roof.slice(3).includes(i) ||
        C.leaf.slice(-2).includes(i));
    const a = snowy
      ? [165 + base[0] * 0.33, 190 + base[1] * 0.25, 210 + base[2] * 0.18]
      : base;
    if (C.glow.includes(i) && lit(time)) return base;
    return a.map((v, k) =>
      Math.max(
        0,
        Math.min(
          255,
          Math.round((v + seasonTint[k]) * matrix[k] + matrix[3 + k]),
        ),
      ),
    );
  });
  return variants.map((v, i) =>
    Array.from({ length: 16 }, (_, j) => {
      const fog =
        time === "Dawn" ? 2 : time === "Dusk" ? 1 : time === "Night" ? 1 : 0;
      if (
        j >= fog ||
        C.glow.includes(i) ||
        C.roof.includes(i) ||
        C.bark.includes(i)
      )
        return v;
      const group = Object.values(C).find((r) => r.includes(i))!;
      const highlight =
        variants[group[Math.min(group.length - 1, group.indexOf(i) + 1)]];
      return v.map((channel, k) =>
        Math.round(channel * 0.65 + highlight[k] * 0.35),
      );
    }),
  );
}
export function random(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}
export function hash(x: number, y: number) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
