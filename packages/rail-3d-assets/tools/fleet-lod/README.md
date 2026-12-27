# Fleet LOD

Makes a middle and a far level for the trains of `p4-fleet`. Node only, no Blender. The originals are read, never written.

| Level | From | What it is |
|---|---|---|
| near | 0 m | The original file |
| mid | 30 m | Outside of the car with every contract node (`door_*`, `bogie_*`, `wheelset_*`, `sign_*`, `saloon_lcd_*`, `cab_*`) and its pivot. Behind the windows only floor, ceiling and seats, coarse |
| far | 80 m | One shell with closed doors, plus `bogie_*`, `wheelset_*`, `sign_*` and `light_*`. No interior, no surface pictures except lettering, front pattern, lamps and signs |

## One command per train

```sh
node tools/fleet-lod/build.ts --series <series> --version <YYYY.MM.DD-n>
```

Run it in `packages/rail-3d-assets` with `SENKIRO_PACKS_DIR` set, after `pack.py` has written the train to `p4-fleet.ts`. It checks the hash of each original, writes `p4-fleet-lod/<series>/<version>/` with `pack-index.json`, and refreshes the entry in `src/manifests/p4-fleet-lod.ts`. A finished version is never overwritten. When the original gets a new version, make the levels again: the test compares both.

- `--jobs 4`: cars at the same time, one process each, about 0.6 GB per process.
- `--check`: builds again and fails unless every file is byte for byte the same. Writes nothing.

New node names need no change here: an unknown node counts as outside and stays. Only when a series names its saloon parts differently, extend `INSIDE` and `drop` in `rules.ts`.

## Look at it

```sh
node tools/fleet-lod/shots.ts  --series <series> --car <car> --out <dir>
node tools/fleet-lod/frames.ts --series <series> --cars lead,mid,…,lead-rear --out <dir>
```

`shots.ts` draws the three levels from the same place at 30, 80 and 200 m; each picture shows near, mid and far from top to bottom. `frames.ts` measures frame time and memory on the card for a whole train, one browser after the other. Both need the Chromium of the web app.

## In the runtime

`@senkiro/rail-3d-assets/p4-fleet-lod` offers:

- `fleetLodPath(pack, file, level)`: path below the pack root, in the form `fleetModelPath` uses; `null` if this version has no such level.
- `pickFleetLod(distance, current)`: level for a distance, with hysteresis.
- `fleetLodHasNode(series, level, node)` and `droppedNodes`: what a level no longer has.

Four things to mind:

- `far` has no door nodes. Take the rest positions from `near` or `mid`.
- `mat_v3_decals` keeps its texture coordinates, but its picture is 1024 px in `mid` and 512 px in `far`. Code that copies figures by pixel has to read the 2048 px sheet of `near`.
- Bogies of different levels must not share one instanced mesh.
- Memory on the card falls most once no car of a series is `near`: a near car brings most pictures of its train with it.

## How a level is made

1. Pictures shrink by the mean of the area each pixel covers, colours in linear light. Where a level has no picture, its mean goes into the factors of the material.
2. Loose parts below a size disappear, then `meshoptimizer` removes edges up to an error in metres. The skin has a much tighter limit, because stripes lie only millimetres in front of the steel. Lamps keep at least three quarters of their surface.
3. Some layers have paint only 0.4 to 1.5 mm above them: the roof, the core of a door, and the sheet of a door with stripes or a second colour on it (`DOOR_PAINT`). They sink 5 mm into the car (10 mm for the core of a striped door), or they would flicker through, as they do on the originals from about 80 m on (`sinkM` in `rules.ts`).
4. Triangles that cannot be seen from any of 49 directions outside are dropped.
5. Draco, as in the originals.
