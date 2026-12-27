# Profiled running gear

Add the following keys to a car or its defaults. Distances are in metres. The presence of `sideFrame` opts into the profiled axle-beam assembly. Omitting it keeps the original bogie and wheelset builders.

```json
{
  "bogies": {
    "type": "beam",
    "centers": [-6.9, 6.9],
    "wheelbase": 2.1,
    "wheel": 0.86,
    "gauge": 1.067,
    "motors": true,
    "sideFrame": {
      "material": "graphite",
      "wheelMaterial": "switch",
      "z": 0.94,
      "depth": 0.22,
      "outline": [
        [-1.28, 0.82], [-0.82, 0.82], [-0.32, 0.69], [0.32, 0.69],
        [0.82, 0.82], [1.28, 0.82], [1.28, 0.62], [0.72, 0.62],
        [0.54, 0.38], [-0.54, 0.38], [-0.72, 0.62], [-1.28, 0.62]
      ],
      "axleBox": { "radius": 0.146, "depth": 0.27, "bolts": 6 },
      "spring": { "seat": 0.69, "airRadius": 0.27, "radius": 0.092, "height": 0.095 },
      "traction": { "reach": 0.29, "radius": 0.048, "bracket": 0.71, "y": 0.442 }
    }
  },
  "underfloor": {
    "cabinets": {
      "L": [
        { "x": 0.86, "w": 1.6, "h": 0.7, "z": 1.18, "depth": 0.64,
          "top": 0.874, "material": "service", "panels": [[2, "bolted"], [1, "flush"]] }
      ],
      "R": [[0.8, 1.2, 0.55, 1.15, 2, "sealed"]]
    },
    "tanks": [[2.6, 4.02, 0.615, -0.86, 0.249, false, "switch", 0.14]]
  }
}
```

Each outline point gives longitudinal distance from the bogie pivot in **half-wheelbases** and height above rail in metres. Omit the closing point. Set `z` to the positive side beam centre offset. Keep it outside the wheel web. The wheel diameter sets the axle height and the tread touches Y = 0. Use `motors: false` on trailers. Check the primary coil radius and rise against the axle box and horn. The secondary bellows starts at `seat`. The traction link runs from the pivot to `reach` towards the car end. The external damper bracket sits `bracket` towards the car centre with its pin at `y`. Adjust these values together when changing the outline.

Cabinet objects coexist with legacy arrays. The positive `z` measures to the housing face before panel relief. Each panel is a positive width weight and one of `flush`, `bolted`, `fins` or `band`, ordered from negative to positive X on both sides. Use at least 0.25 m per panel and 0.35 m of height for the illustrated fittings. Optional `depth`, `top` and `material` default to the example values. For a dished reservoir, supply the existing seventh tank argument (material). An optional eighth value sets the outward reach of both end pipes before they turn up to the floor. Omit it for no pipes. Verify bracket contact, wheel clearance and equipment spacing in a side view and a low oblique view for each car.
