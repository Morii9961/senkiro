"""Focused synthetic geometry counterexamples for the offline census derivation."""
import importlib.util
import unittest
from pathlib import Path

from shapely.geometry import MultiPolygon, Polygon, box
from shapely.strtree import STRtree

spec = importlib.util.spec_from_file_location(
    "municipalities", Path(__file__).with_name("build-municipalities.py")
)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def lon_lat(x, y):
    return list(builder.TO_LON_LAT(x, y))


class ClassificationTests(unittest.TestCase):
    def test_island_and_hole(self):
        district = MultiPolygon([
            Polygon(box(0, 0, 500, 500).exterior.coords,
                    [box(100, 100, 300, 300).exterior.coords]),
            box(600, 0, 800, 200),
        ])
        index = STRtree([district])
        self.assertEqual(builder.classify(lon_lat(50, 50), index, ["a"]), ("a", None, []))
        self.assertEqual(builder.classify(lon_lat(700, 100), index, ["a"]), ("a", None, []))
        self.assertEqual(builder.classify(lon_lat(200, 200), index, ["a"]),
                         (None, "outside-coverage", []))

    def test_near_edge_and_equal_boundary_use_neither_candidate(self):
        index = STRtree([box(0, 0, 500, 500), box(500, 0, 1000, 500)])
        for x in [490, 500, 510]:
            self.assertEqual(builder.classify(lon_lat(x, 250), index, ["a", "b"]),
                             (None, "ambiguous-boundary", ["a", "b"]))

    def test_missing_coordinates(self):
        self.assertEqual(builder.classify(None, STRtree([]), []),
                         (None, "missing-coordinates", []))


if __name__ == "__main__":
    unittest.main()
