# P4 fleet template

One folder per series, one shared code base. A new train is `spec.json`, `art.ps1`, `shots.json` and, for its face and cab, `parts.py`. Nothing in `common/` names a series; `tests/p4-fleet-spec.test.ts` checks that.

Axes are glTF metres: +X towards car 1, +Y up, +Z right, rail top Y=0. L is −Z.

## Making a train

1. Copy the nearest series folder: `e235-000` (bench saloon, twin pantograph) or `e235-1000` (moulded saloon, crew door, double deck).
2. Collect sharp photos first: front, square side elevation, roof, bogie, cab, saloon, car end. Measure openings, stripes and equipment on the side elevation; use the published body length as the scale.
3. Fill `spec.json` with `cars.mid` only and run build, audit and a 10-sample review. An ordinary intermediate car needs no Python.
4. Draw textures in `art.ps1` with the helpers of `artkit.ps1`. Label and decal rectangles in the spec are pixels of its 2048 px atlases.
5. Write the front, cab and lamps in `parts.py`, then add the remaining cars.
6. Run `compare.py` or rebuild `e235-000` whenever `common/` changes. The older trains must stay byte-identical.
7. Pack, refresh the manifest, render at 40 samples and look at every plate next to its photo.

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
| `sides.L/R` | Bays from rear to front. `panes` {x, w, y, h, r, corner, tint, reveal, open}; `mullions` [x, y, h, …]; `finish`, `beads`, `lining`, `low`, `high` override the body per bay |
| `doors` | `kind` double or single; `x`; `leaf`, `height`, `centerY`, `glass`, `skin`, `leafLabels`, `edgeStrip`, `header`, `displays`, `threshold`, `jamb`, `surround`; single leaves need `slide` ±1 |
| `crewDoor`, `nose` | Lead car. `crewDoor.type` recessed or flush; `nose` blends the body into the cab cap |
| `decals`, `fittings`, `sideSign` | Outside plates, small parts (`doorButton`, `speaker`, `pilot`, `jackCover`, `cock`, `doorLamp`) and the destination sign |
| `gangway` | End sheet, bellows and drawgear. `frame` closes the open ends of skin, lining and roof |
| `bogies` | `type` coil or beam, `centers`, `wheelbase`, `wheel`, `motors` |
| `underfloor` | `cabinets.L/R` [x, w, h, z, doors, vent], `tanks` [x0, x1, y, z, r], `fittings`, `trunk` |
| `hvac` | List. `type` arched or split; `from`, `to`, `split`, `half`, `bottom`, `top`, `slots`, `mirror` |
| `roof` | `ribs` or walkways, and `fittings` (`antennaDrum`, `antennaDisc`, `antennaFin`, `flare`, `vent`, `cable`, `tank`, `conduit`) |
| `pantograph` | `type` twin or single; `head`, `contact`, `base`, `pivot`, `knee` |
| `saloon` | `kit` bench or moulded; `seats`, `screen`, `pole`, `straps`, `crossbars`, `freeSpaces`, `ceiling`, `lcds`, `floor`, `plates`, `posters`, `ends`, `toilet` |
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

## parts.py

Optional hooks: `body_extra(car, m, windows)` adds to the body and glazing meshes while they are being built, and `build(car)` emits further nodes. Build with `kit.Batch`: collect faces, then `emit(name, pivot, parent, **extras)`. Steel has a normal map, so mirrored outer panels need `face_out(start, side)`; the audit rejects steel that points inwards.

## Nodes the runtime may rely on

- `door_<L|R><n>_<a|b>` with `extras.strokeX`: rest translation plus `strokeX` × opening. Doors rest closed. Number 1 is at the front.
- `gangway_door_*` and `cab_sliding_door` with `slideZ`, `toilet_door` with `slideX`. Gangway doors rest open.
- `bogie_front/rear` with `wheelset_*` children, `body_shell`, `side_glazing`, `sign_dest_*`, `saloon_lcd_*`, `light_head_*`, `light_tail_*`, `pantograph_main`.
