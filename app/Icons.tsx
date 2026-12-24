const paths = {
  build:
    "M14 12 5 21a2 2 0 0 1-3-3l9-9 M7 5l3-3c3-1 7 1 9 3l-4 1 3 3 2-1 3 3-5 5-3-3 1-2-5-5-2 1z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5 20 20M20 4l-1.5 1.5M5.5 18.5 4 20",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  music:
    "M9 17V5l12-3v13M9 9l12-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0",
  mute: "M9 17v-5M9 5l12-3v13M14 8l7-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0 M3 3l18 18",
  erase:
    "M3 13l10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-10 10H7l-4-4a3 3 0 0 1 0-4ZM7 9l8 8M11 21h11",
  undo: "M9 5 3 11l6 6M3 11h11q7 0 7 8",
  redo: "M15 5l6 6-6 6M21 11H10q-7 0-7 8",
  camera:
    "M4 6h3l2-3h6l2 3h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  center:
    "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4M12 18v4M2 12h4M18 12h4M12 11v2",
  menu: "M3 6h8m4 0h6M3 18h8m4 0h6M3 12h3m4 0h11M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M15 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  close: "M5 5l14 14M19 5 5 19",
  rotate: "M3 10a9 9 0 1 1 2 8M3 3v7h7",
  dice: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.3M12 12h.3M16 16h.3",
  expand: "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
  save: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  load: "M12 15V3m-5 5 5-5 5 5M3 16v5h18v-5",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name }: { name: SymbolName }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Blossom() {
  const rows = [
    "......p..p......",
    ".....pwwwwp.....",
    ".....pwpppp.....",
    "..pp.ppppps.pp..",
    ".pwwppppppppwwp.",
    "pwwpppsppssppppp",
    ".pppppgyygppppp.",
    "..sppyyyyyyppss.",
    "...sspyyyyppss..",
    "..ppppsyyspppp..",
    ".pwwpppsspppppp.",
    ".pwpppps.sppppp.",
    ".ppppps..sppppp.",
    "..psps....ssps..",
    "....s......ss...",
  ];
  return (
    <svg
      aria-hidden="true"
      width="43"
      height="43"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
    >
      {rows.map((row, y) =>
        [...row].map((c, x) =>
          c === "." ? null : (
            <rect
              key={x}
              x={x}
              y={y}
              width="1"
              height="1"
              fill={
                (
                  {
                    p: "#ffa3bd",
                    s: "#d86687",
                    w: "#ffe0dd",
                    g: "#ff9851",
                    y: "#ffe46e",
                  } as Record<string, string>
                )[c]
              }
            />
          ),
        ),
      )}
    </svg>
  );
}
