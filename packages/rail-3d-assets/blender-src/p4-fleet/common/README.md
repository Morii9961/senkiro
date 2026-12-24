# P4 fleet template

One folder per series, one shared code base. A new train is `spec.json`, `displays.json`, `art.ps1`, `shots.json` and, for its face and cab, `parts.py`. Nothing in `common/` names a series; `tests/p4-fleet-spec.test.ts` checks that.

Axes are glTF metres: +X towards car 1, +Y up, +Z right, rail top Y=0. L is −Z.

## Making a train

1. Copy the nearest series folder: `e235-000` (bench saloon, twin pantograph), `e235-1000` (moulded saloon, crew door, double deck) or `e233-0` (moulded saloon with coved ceiling, shared cab, single-arm pantograph, double deck with end rooms). Do not copy the lamps of `e235-000`: it repeats an older model whose head and tail lamps are wrong. Measure lamps for every new train on photos with the head lamps lit and with the tail lamps lit.
2. Collect sharp photos first: front, square side elevation, roof, bogie, cab, saloon, car end. Measure openings, stripes and equipment on the side elevation; use the published body length as the scale.
3. Fill `spec.json` with `cars.mid` only and run build, audit and a 10-sample review. An ordinary intermediate car needs no Python.
4. Write the signs and screens in `displays.json`, see [Screens](#screens).
5. Draw textures in `art.ps1` with the helpers of `artkit.ps1`. Label and decal rectangles in the spec are pixels of its 2048 px atlases.
6. Write the front, cab and lamps in `parts.py`, then add the remaining cars.
7. Run `compare.py` or rebuild `e235-000` whenever `common/` changes. The older trains must stay byte-identical.
8. Pack, refresh the manifest, render at 40 samples and look at every plate next to its photo.

```sh
pwsh -NoProfile -File e235-1000/art.ps1 -OutputDir <textures>
blender -b --factory-startup --python-exit-code 1 -P common/build.py  -- --series e235-1000 --art <textures> --out <glb> [--car mid]
blender -b --factory-startup --python-exit-code 1 -P common/audit.py  -- --series e235-1000 --glb <glb> [--car mid]
blender -b --factory-startup --python-exit-code 1 -P common/review.py -- --series e235-1000 --glb <glb> --out <plates> --samples 10 --scale .6 [--only 20 21]
python common/pack.py --series e235-1000 --glb <glb> --out <packs>/p4-fleet --version <version> --commit <sha> --manifest ../../src/manifests/p4-fleet.ts
```

Use `pwsh` 7; Windows PowerShell reads these files in the wrong encoding. Cars build and audit in parallel. Only one Cycles process may run at a time.

## spec.json

`defaults`, then `groups[car.group]`, then the car itself are merged key by key. Lists are replaced whole. `sides.R` may be `"L"` when both sides are equal.

| Key | Meaning |
|---|---|
| `series`, `title`, `sources`, `estimated`, `attributions` | Identity and provenance. `pack.py` copies them to the manifest and pack index |
| `mesh.smoothAngleDeg` | Edge angle above which shading stays hard |
| `materials` | New or changed materials: `color`, `metallic`, `roughness`, `texture`, `uvScale`, `clearcoat`, `clearcoatRoughness`. `paint: true` marks a painted body, see below. The common set is in `kit.py` |
| `couplingLength` | Distance between coupling faces, for placing cars in a consist |
| `body` | `rear`, `front`, `width`; `wall` [low, high]; `glazing`, `skin`, `lining` planes; named `finishes` [material, y0, y1] and `beads` [material, y, z, height, depth]; `slabs`, `sills`, `eave`, `crown`, `roofInner`, `rails`; `spans` splits roof and floor of a double-deck car |
| `body.taper` | [y, inset] pairs that lean the lower body side inwards. Skin, beads, doors and decals follow |
| `sides.L/R` | Bays from rear to front. `panes` {x, w, y, h, r, corner, tint, reveal, open}; `mullions` [x, y, h, …]; `finish`, `beads`, `lining`, `low`, `high` override the body per bay |
| `doors` | `kind` double or single; `x`; `leaf`, `height`, `centerY`, `glass`, `skin`, `leafLabels`, `edgeStrip`, `header`, `displays`, `threshold`, `jamb`, `surround`; single leaves need `slide` ±1 |
| `crewDoor`, `nose` | Lead car. `crewDoor.type` recessed or flush; `nose` blends the body into the cab cap |
| `decals`, `fittings`, `sideSign` | Outside plates, small parts (`doorButton`, `speaker`, `pilot`, `jackCover`, `cock`, `doorLamp`) and the destination sign |
| `gangway` | End sheet, bellows and drawgear. `frame` closes the open ends of skin, lining and roof |
| `bogies` | `type` coil or beam, `centers`, `wheelbase`, `wheel`, `motors` |
| `underfloor` | `cabinets.L/R` [x, w, h, z, doors, vent], `tanks` [x0, x1, y, z, r], `fittings`, `trunk` |
| `hvac` | List. `type` arched, split or domed; `from`, `to`, `split`, `half`, `bottom`, `top`, `slots`, `mirror`. `domed` adds `band`, `bolts`, `grid` and `fan` |
| `roof` | `ribs` (one set or a list), `strips` or walkways, and `fittings` (`antennaDrum`, `antennaDisc`, `antennaFin`, `flare`, `vent`, `cable`, `tank`, `conduit`, `ventBox`, `grab`, `pad`, `arrester`, `signalTube`) |
| `cab` | Shared driving cab of `cab.py`: `front`, `header`, `seat`, `desk`, `partition`. The series `parts.py` calls it; trains with another desk draw their own |
| `pantograph` | `type` twin or single; `head`, `contact`, `base`, `pivot`, `knee`; `turn` points the single arm the other way |
| `saloon` | `kit` bench or moulded; `seats`, `screen`, `pole`, `stanchion`, `rackEnds`, `straps`, `crossbars`, `freeSpaces`, `ceiling`, `lcds`, `floor`, `plates`, `posters`, `ends`, `toilet`. `ceiling.type` `coved` bends the walls into a flat ceiling and carries posters on the cove |
| `deck` | Double-deck car, see below. Replaces `saloon.kit` |
| `audit` | What the car must satisfy: `length`, `clear` boxes, `glazing` ray positions, `screens` seen from the driver's eye, `steps`, `contactHeight` |

### Painted bodies

Stainless trains keep `brushed` and `dull` and get no lacquer. For a painted or metallic body give each colour `"paint": true`: it starts as a metallic base coat with `clearcoat` 0.92 and `clearcoatRoughness` 0.06, and every value can be overridden. Keep `clearcoat` within 0.85–1.0 and `clearcoatRoughness` within 0.05–0.10; the spec test checks both. Point the body at these materials through `body.skin`, `finishes` and the bay `finish`. The GLB carries the lacquer as `KHR_materials_clearcoat`.

`paint_sample.py` builds a small body section from `paint_sample.json`, two lacquered colours beside an unlacquered one, and packs it:

```sh
blender -b --factory-startup --python-exit-code 1 -P common/paint_sample.py -- --out <packs>/p4-fleet --version <version> --commit <sha>
```

Take the `lamp` colour from saloon photos of the train. The common value is the warm white of the first series.

### Double deck

`deck.from/to` bound the two-storey part. `inset` narrows every shared side fitting from the 2.95 m body. `side` holds the curved upper wall section, its windows and `jointFrom`, the height above the door pockets where the end closing plates start, `cover` the ribbed roof cowling, `skirt` the low tub, `floor` the three heights, `ceiling` both ceiling sections with lamps, metal panel and air slots, `ends.front/rear` the bulkhead, stair pivot, partition and end room (`service`, `washroom`) of each end, `rows` one entry per seat row.

Optional parts, all used by `e233-0`: `cornice` {from, to, lift, vents, hooks} is a leaning band with air outlets and coat hooks above the upper windows, `posts` puts grab posts at the aisle ends, `screen` {material, w, h, frame, dy, sign} builds one housing for the picture and the car marks, `ends.*.pocket` opens the partition for a sliding door, `ends.*.saloonEnd` moves the last wall of a side, and `skirt` {low, top, foot, head, r, end} shapes a tub that narrows downwards.

## Screens

`displays.json` holds every frame of every sign and screen. `art.ps1` draws the default frame of each from it and the GLB carries only that one; the other frames are there for the runtime. Screen textures are never drawn by hand in `art.ps1`, except gauges and original advertising.

### 1. Photos first

Collect at least three legible photos each of the front sign, the side sign and the screens above the doors, then the cab. Wikimedia Commons categories, press previews and one passenger's ride report are the best places: a ride report often shows the same train on every screen within an hour. Shoot times in the EXIF data identify the train in the timetable. Record page, author, licence, date and what is visible. Photos stay out of Git.

Draw only what a photo shows. A screen or page without a photo goes on the `notPhotographed` list. Unknown dwell times are `null`; the frame time of a GIF or an edited clip is not the time of the sign.

### 2. One real train

Pick a train that runs today and check number, type, destination, stops and times in the operator's timetable. All default frames show this train at one station and minute. A default frame put together from two photos says so in `composed`.

### 3. Count the dots

Take the photo with separate dots and run `read_dots.py`, first used in `e235-1000/`:

```sh
python -I e235-1000/read_dots.py <photo> 128 32 428,659 1929,660 1962,1029 388,1030 --view fit.png
```

Try a wide range of sizes, not only those near the first guess (rows are usually 24, 32 or 48), and keep the one with the best score whose first and last rows and columns are dots in `fit.png`. The printed raster needs correction by eye: overexposed centres look white, and thin gaps close. Check the count against the shape: dots are square, so columns to rows must match width to height in a photo taken straight on. If a long sign fits several counts equally well, the lens bends the row of dots; follow the dots from end to end before counting. Where no photo is sharp enough, measure the ink boxes in dots and let `artkit.ps1` set a font into them.

### 4. Write the file

| Key | Meaning |
|---|---|
| `train`, `sources` | The chosen train with its timetable; one entry per photo page |
| `fonts`, `inks` | Short names for font and style, and for LED colours. Ink `k` is an unlit dot |
| `screens.<name>` | `nodes`, `material`, `kind` led or lcd, `dots` and `dotPx` or `canvas`, `margin` for plain window around a dot field in dots [each side, above and below], `default`, `rotation`, `frames`; `bind` names values that change per car |
| `frames.<name>` | `content` in plain words, `seconds`, `source`, and one way to draw it |
| `zones`, `dots`, `text`, `symbol`, `number` | LED: colour fields with an optional downward gradient, raster rows, fitted text, station number, train number |
| `elements` | LCD: `rect`, `round`, `disc`, `poly`, `text`, `symbol`, `mark`, `pict`, `clover`, drawn in order. `symbol` takes `ring` for the line colour, `edge` for an outer rim and `code` for the three-letter station code |

Boxes are `[x, y, width, height]`. A text `box` is the outline of the ink, so measure it straight from the rectified photo. Text with `at`, `size` and `rotate` starts on the baseline instead.

Give each screen its own material and a panel whose UV fills 0–1 (`Batch.panel` does). Keep the node names of the last section. Set `dots × dotPx` to at least 1024 px across.

```powershell
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
Save-DefaultFrames
```

Do not draw operator logos or copy real advertising. Line and station marks that belong to the screen may be drawn.

### 5. Acceptance

- `art.ps1 -OutputDir <textures> -FrameSheet <png>` puts all frames on one sheet. Compare it with the photos at full size.
- `tests/p4-fleet-spec.test.ts` picks up every `displays.json`: sources, raster sizes and one train on all default frames.
- `compare.py` against the last pack shows the same triangles, nodes and bounds. Older trains rebuild byte for byte.
- Add close-ups to `shots.json` with the camera near the photographer's place. Emission washes colours out in the render; darken filled LED fields until render and photo agree.

## parts.py

Optional hooks: `body_extra(car, m, windows)` adds to the body and glazing meshes while they are being built, and `build(car)` emits further nodes. Build with `kit.Batch`: collect faces, then `emit(name, pivot, parent, **extras)`. Steel has a normal map, so mirrored outer panels need `face_out(start, side)`; the audit rejects steel that points inwards.

## Nodes the runtime may rely on

- `door_<L|R><n>_<a|b>` with `extras.strokeX`: rest translation plus `strokeX` × opening. Doors rest closed. Number 1 is at the front.
- `gangway_door_*` and `cab_sliding_door` with `slideZ`, `toilet_door` with `slideX`. Gangway doors rest open.
- `bogie_front/rear` with `wheelset_*` children, `body_shell`, `side_glazing`, `sign_dest_*`, `saloon_lcd_*`, `light_head_*`, `light_tail_*`, `pantograph_main`.
