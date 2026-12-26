"""JR West 225-100 series hooks: painted front face, cab desk, auxiliary seats, ceiling LCDs and accessible toilet."""
import cab_225
import front
import interior


def build(car):
    if car.get("nose"):
        front.front(car)
        cab_225.build(car)
    interior.build(car)
