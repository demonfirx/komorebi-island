# Komorebi Island · art direction

The reference is the written Japanese countryside brief. Compose a walk from a sunny shore up through a koi garden to a vermilion shrine. Leave quiet stretches of water and grass between masses of blossom. The 2:1 ground grid has 16 × 8 pixel tiles and 12 pixel banks. One world texel always means one painted pixel.

## Colour and light

Use the indices in game/palette.ts. Shared shadows connect the ramps. Grass runs from pine green to yellow shoots, foliage from ink teal to lime, sakura from berry to warm ivory and maple from wine to persimmon. Bark and cedar share plum shadows and honey cuts. Plaster and paper use cream highlights. Roof and stone run from indigo to slate and pearl, earth and sand from umber to biscuit, water from petrol to sea glass, lacquer from oxblood to tangerine. The upper left sun lights tops first, then left faces. Recess the right face and draw the contact seam in the darkest local colour.

## Pixel discipline

- Build leaves in overlapping stepped masses with broken, off-centre edges. Put two or three petal clusters on a lit shoulder. Avoid concentric shading and scattered single dots.
- Follow two horizontal pixels with one vertical step along an eave. Keep the underside dark and break the silhouette with raised end caps. Avoid black outlines and smooth transforms.
- Restrict ordered dither to colour transitions, shore depth and cast light. Keep paving and broad walls in solid planes. Drop shadows trail down and right.
- Inspect at 2× for composition and at 4× for broken stair steps, isolated pixels, seams and contact shadows. Compare sprite sheets against grass and checks across all seasonal and lighting combinations.

## Production pass

The base palette uses 71 shared swatches across 13 ramps. The red byte addresses a unique column in the grade texture. Preserve unique addresses when extending the palette. Inspect generated checkerboard and turf strips for every frame. At dusk keep warm window panes legible against the cool tiles. Break up water reflections in short horizontal steps and let the foam trace the bank. Cherry clusters shed small petals onto the turf. Conifers retain a triangular silhouette and darker right branches in each season.

Use 1920 × 1080 and 3840 × 2160 captures to inspect the final framing. The 4K panorama renders a 768 × 432 art window at exactly 5× with all controls hidden. Keep the dock low enough to leave the koi, torii and sanctuary unobstructed.
