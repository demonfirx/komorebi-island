# Komorebi Island

One static Next.js App Router export, TypeScript strict mode. The site runs at the repository base path on GitHub Pages. React owns controls and loads the browser-only Pixi scene. Zustand holds user choices and edit history. Frame state belongs to the engine.

## Delivery order

1. Inspect a 24 × 24 shore study with one shrine, cherry tree, bank, moving grass, foam and palette grading. Record 2×, 4× and sprite views. The latest request authorizes continuing through publication after this review.
2. Extend to 192 × 192. Bake independent terrain caches with shared corner samples. Check panning, integer zoom, shore joins and the elevated ground pick.
3. Sort instances, animate plants, water, wildlife and the sky. Review overlaps against a sort overlay.
4. Complete the registry and the sprite contact sheet. Exercise painting, prop transforms, history and save recovery.
5. Check the time, seasons, weather and Web Audio controls. Test mobile input, production export, public routes and the published build.

## Files

- game/palette.ts and game/art.ts own the ramps, pixel primitives, generators and atlas.
- game/world.ts owns coordinates, heights, shore transitions and seeded placement.
- game/engine.ts owns the renderer, viewport, ticking and teardown.
- game/store.ts owns commands, snapshots and import validation.
- app/ owns the island UI and dev/sprites contact sheet.
- Local review captures go to review/. Save files stay in the browser or an explicit JSON download.

## Run and review

Run `npm ci` and `npm run dev`. Use `/?study` to view the 24-tile shore without touching the main save. The development-only `/?tune` panel controls gusts, cloud density and the sort overlay. Visit `/dev/sprites/` for frame strips on both backgrounds. Select the season, light and item at the top. The gallery mounts visible strips as you scroll.

The game uses one Pixi Application. It uploads a pixel canvas to a low-resolution render target and samples it at integer zoom. A paired WGSL and GLSL filter reads palette and water-cycle lookup rows. The drifting cloud layer multiplies the graded scene. The camera keeps the fractional offset for the last blit. Terrain banks cover 32 × 32 cells and share edge samples. Edit commands invalidate the bank and neighbours within the shore-depth radius.

- `game/items.ts` and `game/atlas.ts` define sizes, rotations, frame counts and cached sheets. To replace a sprite, put a horizontal PNG strip in public and set an entry in `game/sprites.json`. A four-frame example is `{"Sakura":{"src":"cherry.png","anchor":[30,55],"footprint":[1,1],"frames":4}}`. Export Aseprite frames untrimmed with equal cell widths. The loader maps colours to the working palette.
- `game/filter.ts`, `game/life.ts`, `game/edit.ts` and `game/audio.ts` own grading, simulation, pointer tools and sound. The original instrumental was generated with Sound. Environmental audio and interface effects use Web Audio.
- Drag clear ground to pan, or hold Space and drag. Use wheel, pinch or the zoom buttons. Select a prop and drag the white handles to reshape it. R and V change orientation and design. Escape ends the current tool. Use Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z for history.
- Settings exports and imports version 1 JSON and prints 3840 × 2160 PNGs. The camera button captures the current viewport. Saves are local to the browser and origin.

## Release

Run `npm run check` and build with `NEXT_PUBLIC_BASE_PATH=/komorebi-island` set in the environment. Publish the contents of `out/` with a root `.nojekyll` to the gh-pages branch. Verify the island, music and gallery from the public subpath.
