# P4 fleet template

One folder per series, one shared code base. A new train is `spec.json`, `displays.json`, `art.ps1`, `shots.json` and, for its face and cab, `parts.py`. Nothing in `common/` names a series; `tests/p4-fleet-spec.test.ts` checks that.

Axes are glTF metres: +X towards car 1, +Y up, +Z right, rail top Y=0. L is −Z.

## Making a train

1. Copy the nearest series folder: `e235-000` (bench saloon, twin pantograph), `e235-1000` (moulded saloon, crew door, double deck), `e233-0` (moulded saloon with coved ceiling, shared cab, single-arm pantograph, double deck with end rooms) or `hankyu-9300` (painted body, transverse seats, gangway door in the front, standard gauge). Do not copy the lamps of `e235-000`: it repeats an older model whose head and tail lamps are wrong. Measure lamps for every new train on photos with the head lamps lit and with the tail lamps lit.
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
| `materials` | New or changed materials: `color`, `metallic`, `roughness`, `alpha`, `emission`, `texture`, `uvScale`, `clearcoat`, `clearcoatRoughness`. `paint: true` marks a painted body, see below. `unlit` is the colour of a lamp lens that is switched off; `color` and `texture` then feed the emission only. The common set is in `kit.py` |
| `couplingLength` | Distance between coupling faces, for placing cars in a consist |
| `body` | `rear`, `front`, `width`; `wall` [low, high]; `glazing`, `skin`, `lining` planes; named `finishes` [material, y0, y1] and `beads` [material, y, z, height, depth]; `slabs`, `sills`, `eave`, `crown`, `roofInner`, `rails`; `spans` splits roof and floor of a double-deck car |
| `body.taper` | [y, inset] pairs that lean the lower body side inwards. Skin, beads, doors and decals follow |
| `body.inset` | Narrows every side fitting from the 2.95 m body of the first series, for a train of another width. Only body, doors and saloon are moved; underframe, roof equipment and `parts.py` use true coordinates |
| `body.eaveSkin`, `body.roofInner` | Colour of the roof shoulder; `roofInner` may be a polyline [[y, z], …] under a low shoulder |
| `sides.L/R` | Bays from rear to front. `panes` {x, w, y, h, r, corner, tint, reveal, open}; `bars` [dx, w, depth, material] and `blinds` [dx, w, drop] behind a wide pane; `mullions` [x, y, h, …]; `finish`, `beads`, `lining`, `low`, `high` override the body per bay |
| `doors` | `kind` double or single; `x`; `leaf`, `height`, `centerY`, `glass`, `skin`, `leafLabels`, `edgeStrip`, `header`, `displays`, `threshold`, `jamb`, `surround`; optional `perDoor` in `x` order (each entry overrides `leaf` and/or `opening`, `{}` inherits both); single leaves need `slide` ±1. Painted trains: see [Painted bodies](#painted-bodies) |
| `crewDoor`, `nose` | Lead car. `crewDoor.type` recessed, flush or painted; `nose` blends the body into the cab cap |
| `decals`, `fittings`, `sideSign` | Outside plates, small parts (`doorButton`, `speaker`, `pilot`, `jackCover`, `cock`, `doorLamp`) and the destination sign. `sideSign` may be a list; give each its own `node` and `material` |
| `gangway` | End sheet, bellows and drawgear. `frame` closes the open ends of skin, lining and roof, `post` is the width of its corner posts. `window` cuts a window beside the bellows, `endPlate` closes the end up to the roof line in the body colour, `lintel` [y0, half width, y1] sets the strip above the bulkhead |
| `bogies` | `type` coil, beam or bolster, `centers`, `wheelbase`, `wheel`, `motors`, `gauge` (default 1.067). `bolster` adds `linkSide`, `bracket`, `wheelMaterial` and `frameZ`, see [Standard gauge](#standard-gauge) |
| `underfloor` | `cabinets.L/R` [x, w, h, z, doors, vent, material], `tanks` [x0, x1, y, z, r], `fittings`, `trunk` |
| `hvac` | List. `type` arched, split, domed or vault; `from`, `to`, `split`, `half`, `bottom`, `top`, `slots`, `mirror`. `domed` adds `band`, `bolts`, `grid` and `fan`. `vault` is a low barrel between side covers: `x`, `length`, `half`, `spring`, `crest`, `plates`, `grids`, `seams`, `lugs` |
| `roof.covers` | Curved side covers along both shoulders: `section` [[y, z], …], `spans`, `joint`, `rivets`, `dots`, `vents`, `steps` |
| `roof` | `ribs` (one set or a list), `strips` or walkways, and `fittings` (`antennaDrum`, `antennaDisc`, `antennaFin`, `flare`, `vent`, `cable`, `tank`, `conduit`, `ventBox`, `grab`, `pad`, `arrester`, `signalTube`, `roofBox`, `insulator`) |
| `cab` | Shared driving cab of `cab.py`: `front`, `header`, `seat`, `desk`, `partition`. The series `parts.py` calls it; trains with another desk draw their own |
| `pantograph` | `type` twin or single; `head`, `contact`, `base`, `pivot`, `knee`; `turn` points the single arm the other way. `pantographs` lists further ones of the same car, each with its own `node` |
| `saloon` | `kit` bench, moulded or transverse, the last with keys of its own, see [Transverse saloon](#transverse-saloon); `seats`, `screen`, `pole`, `stanchion`, `rackEnds`, `straps`, `crossbars`, `freeSpaces`, `ceiling`, `lcds`, `floor`, `plates`, `posters`, `ends`, `toilet`. `ceiling.type` `coved` bends the walls into a flat ceiling and carries posters on the cove |
| `deck` | Double-deck car, see below. Replaces `saloon.kit` |
| `audit` | What the car must satisfy: `length`, `clear` boxes, `glazing` ray positions, `screens` seen from the driver's eye, `steps`, `contactHeight`, `flange` (depth of the wheel flange below the rail), `steel: false` for a train without bare steel |

### Painted bodies

Stainless trains keep `brushed` and `dull` and get no lacquer. For a painted or metallic body give each colour `"paint": true`: it starts as a metallic base coat with `clearcoat` 0.92 and `clearcoatRoughness` 0.06, and every value can be overridden. Keep `clearcoat` within 0.85–1.0 and `clearcoatRoughness` within 0.05–0.10; the spec test checks both. Point the body at these materials through `body.skin`, `finishes` and the bay `finish`. The GLB carries the lacquer as `KHR_materials_clearcoat`.

`paint_sample.py` builds a small body section from `paint_sample.json`, two lacquered colours beside an unlacquered one, and packs it:

```sh
blender -b --factory-startup --python-exit-code 1 -P common/paint_sample.py -- --out <packs>/p4-fleet --version <version> --commit <sha>
```

A painted train also needs:

- `body.glazing.frame` {material, w, t, seal, inner}: windows with a bright frame standing on the paint, instead of flush glass.
- `doors.trim: false`, `doors.skin`, `core`, `inner`, `corner`, `strips` [material, dx, y, w, h], `recess` (how far the leaf lies behind the skin), `glass.frame` and `glass.inside`, `opening` with `openingR`, `frame: "painted"`, `jambMaterial`, `sill`.
- `doors.portal: "plain"`: `floor`, `threshold` [z0, z1], optional `warning` strip, `post`, and `header` with its section, `strips` and `housings`. A housing holds one screen: `node`, `material`, `sides`, `doors` (indices), `dx`, `y`, `z`, `tilt`. Set `z` in front of the cornice of the saloon, or the screen disappears behind it.
- `crewDoor.type: "painted"`: a dark joint in the paint, framed drop window, handle and two rails.

Colour without a published value: measure one panel in several photos taken in different light, divide it by a neutral part beside it whose reflectance you can state, and take the median. Write the method and every reading into `estimated` and the report.

Take the `lamp` colour from saloon photos of the train. The common value is the warm white of the first series.

### Double deck

`deck.from/to` bound the two-storey part. `inset` narrows every shared side fitting from the 2.95 m body. `side` holds the curved upper wall section, its windows and `jointFrom`, the height above the door pockets where the end closing plates start, `cover` the ribbed roof cowling, `skirt` the low tub, `floor` the three heights, `ceiling` both ceiling sections with lamps, metal panel and air slots, `ends.front/rear` the bulkhead, stair pivot, partition and end room (`service`, `washroom`) of each end, `rows` one entry per seat row.

Optional parts, all used by `e233-0`: `cornice` {from, to, lift, vents, hooks} is a leaning band with air outlets and coat hooks above the upper windows, `posts` puts grab posts at the aisle ends, `screen` {material, w, h, frame, dy, sign} builds one housing for the picture and the car marks, `ends.*.pocket` opens the partition for a sliding door, `ends.*.saloonEnd` moves the last wall of a side, and `skirt` {low, top, foot, head, r, end} shapes a tub that narrows downwards.

### Transverse saloon

`saloon.kit: "transverse"` builds rows of two-seaters, end benches, cornice, lamps, racks and straps in true coordinates. X is measured from the middle of the car, heights from `floorY`.

| Key | Meaning |
|---|---|
| `seat` | One pair: `width`, `depth`, `height`, `backTop`, `lean`, cloth `plain` and `pattern`, `rest` with its cover, `arm`, `handle`, `pedestal`, and the wooden `board` behind an end seat |
| `rows` | [{`x`, `dir`, `board`}]; `dir` 1 looks towards +X. `board: true` puts the board on the back of the seat |
| `bench`, `benches` | Shape of the long bench; [{`side`, `from`, `seats`, `arms`}], `arms` both, front or rear |
| `cornice` | `section` [[y, z], …] of the beam above the windows; `panels` [x0, x1, y] draws the joints of removable panels |
| `ceiling` | `panels`, `cove`, `lens` (half-oval lamp covers), `slot`, `duct` |
| `rack`, `racks`, `straps`, `hangers`, `frames`, `trim`, `poles` | Racks per window span, strap rails, hanging and framed posters, window trim, grab poles |
| `ends` | End wall with windows, narrow sliding door and `shoulder` [[z, y], …], the upper corner under a low roof edge |

For fixed seats in one direction (limited express, bullet train) give every row the same `dir` and leave out `board`; other seat shapes need a new function beside `seat_pair`.

### Standard gauge

`bogies.type: "bolster"` with `gauge: 1.435` widens the wheelsets; the axle ends stay inside the axle boxes. Motors and gear cases sit between the wheels as drawn in `bogie_bolster`. `linkSide` says on which side of the centre the drag link sits. Set `audit.flange` to the depth of the flange below the rail when the wheel profile is drawn in full. Another bogie needs its own function beside `bogie_bolster`; `wheelsets_wide` can be shared.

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

Try a wide range of sizes, not only those near the first guess (rows are usually 24, 32 or 48), and keep the one with the best score whose first and last rows and columns are dots in `fit.png`. The printed raster needs correction by eye: overexposed centres look white, and thin gaps close. If a long sign fits several counts equally well, the lens bends the row of dots; follow the dots from end to end before counting. Where no photo is sharp enough, measure the ink boxes in dots and let `artkit.ps1` set a font into them.

Then check the shape of every sign, front and side:

1. Dots are square, so the lit field is as wide to its height as columns to rows. A count that breaks this is wrong.
2. Measure the lit field in the photo, from the outer edges of the first and last dots. Bright LEDs spill over by a pixel or two, so take the ratio from the count when both are known.
3. Correct the camera angle with the body. Find two known lengths in the same photo close to the plane of the sign, one across and one up, such as the width of the front panel and the height of its frame. Pixels per metre across and up give the true ratio: (sign height ÷ scale up) ÷ (sign width ÷ scale across). A difference of more than about 3 % between the two scales means the photo is too oblique; take another.
4. Compare the ratio of the panel in the model, `w` to `h`, and that of the case or window around it. Leave the dark border of the window as `margin` or as a case larger than the panel; never stretch the picture to fill it.
5. Lamps that are part of the sign, like the tail lamps of E235-1000, use the same dot pitch.
6. Write photo, pixels, scales and both ratios into the report.

### 4. Write the file

| Key | Meaning |
|---|---|
| `train`, `sources` | The chosen train with its timetable; one entry per photo page |
| `fonts`, `inks` | Short names for font and style, and for LED colours. Ink `k` is an unlit dot |
| `screens.<name>` | `nodes`, `material`, `kind` led or lcd, `dots` and `dotPx` or `canvas`, `margin` for plain window around a dot field in dots [each side, above and below] (negative crops dots hidden behind the bezel), `default`, `rotation`, `frames`; `bind` names values that change per car |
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

Fronts with a vertical face that is curved in plan use `surface.py`: a `Plan` maps width and height onto the curve, and `fill`, `ring`, `frame`, `reveal` and `box` cut panels with openings out of it. `kit.plain()` switches the body inset off while true coordinates are drawn.

## Lamps

- Photograph check first: number, shape, rows and columns, order from left to right, distance to signs and edges, colour lit and unlit, differences between batches. Use at least two sets, one with head lamps lit and one with tail lamps lit.
- Take sizes from the photo with the same correction as the signs: one known length across and one up on the body, see Screens, step 3.
- The runtime finds lamps by the exact material names `mat_v3_head` and `mat_v3_tail`. Every lens that is lit while running uses the one material `head`; two tones of white go into the halves of its texture. Lenses that stay dark use another material.
- Give `head` an `unlit` colour, so that the lens looks right on the rear of the train. The GLB stores head lamps on and tail lamps off.
- The review option `"rear": true` switches both for one plate.

## A lead car at the rear

The GLB of every lead car has its nose at +X. The runtime turns the rear one by 180°. Where the two leads differ, as in `hankyu-9300`, give the rear one a car of its own and describe it turned: `sides.L` of the GLB is then the right side of the real train.

## Nodes the runtime may rely on

- `door_<L|R><n>_<a|b>` with `extras.strokeX`: rest translation plus `strokeX` × opening. Doors rest closed. Number 1 is at the front.
- `gangway_door_*` and `cab_sliding_door` with `slideZ`, `toilet_door` with `slideX`. Gangway doors rest open. `cab_partition_door` may carry `hinge: "Y"`: it turns on its pivot.
- `bogie_front/rear` with `wheelset_*` children, `body_shell`, `side_glazing`, `sign_dest_*`, `sign_type_*`, `saloon_lcd_*`, `light_head_*`, `light_tail_*`, `pantograph_main`, `pantograph_second`.
