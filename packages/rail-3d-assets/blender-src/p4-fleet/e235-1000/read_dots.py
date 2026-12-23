"""Read an LED sign dot by dot from a straight, sharp photo.

python -I read_dots.py <photo> <columns> <rows> x0,y0 x1,y1 x2,y2 x3,y3 --view fit.png

The corners are the outer corners of the dot field, clockwise from the top left, right to
about half a dot. The script moves them until the dot centres are as bright and the gaps as
dark as possible, prints the fitted corners and the score, and writes a straightened view with
14 px per dot. Check on the view that the first and last column and row are really dots: a
field that is off by one still fits well. Then it prints the lit dots as rows of characters:
'#' white or yellow, '.' anything else. Needs numpy and Pillow.
"""
import argparse

import numpy as np
from PIL import Image


def homography(src, dst):
    a, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return np.append(np.linalg.solve(np.array(a, float), np.array(b, float)), 1).reshape(3, 3)


def sample(image, corners, w, h, x, y):
    q = np.stack([x, y, np.ones_like(x)], -1) @ homography([(0, 0), (w, 0), (w, h), (0, h)], corners.reshape(4, 2)).T
    x, y = q[..., 0] / q[..., 2], q[..., 1] / q[..., 2]
    x, y = np.clip(x, 0, image.shape[1] - 2.01), np.clip(y, 0, image.shape[0] - 2.01)
    i, j = x.astype(int), y.astype(int)
    a, b = x - i, y - j
    if image.ndim == 3:
        a, b = a[..., None], b[..., None]
    return (image[j, i] * (1 - a) + image[j, i + 1] * a) * (1 - b) + (image[j + 1, i] * (1 - a) + image[j + 1, i + 1] * a) * b


def nelder_mead(f, x, step, rounds):
    points = [x] + [x + step * e for e in np.eye(len(x))]
    values = [f(p) for p in points]
    for _ in range(rounds):
        order = np.argsort(values)
        points, values = [points[i] for i in order], [values[i] for i in order]
        mean = np.mean(points[:-1], 0)
        p = 2 * mean - points[-1]
        v = f(p)
        if v < values[0]:
            q = 3 * mean - 2 * points[-1]
            u = f(q)
            p, v = (q, u) if u < v else (p, v)
        elif v >= values[-2]:
            p = (mean + points[-1]) / 2
            v = f(p)
            if v >= values[-1]:
                points = [points[0]] + [(q + points[0]) / 2 for q in points[1:]]
                values = [values[0]] + [f(q) for q in points[1:]]
                continue
        points[-1], values[-1] = p, v
    best = int(np.argmin(values))
    return points[best], values[best]


def fit(image, corners, w, h, tries=14):
    grey = np.sqrt(image.max(-1))
    x, y = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5)

    def score(c):
        centre = sample(grey, c, w, h, x, y).mean()
        return sample(grey, c, w, h, x + .5, y).mean() + sample(grey, c, w, h, x, y + .5).mean() - 2 * centre

    pitch, random = (corners[2] - corners[0]) / w, np.random.default_rng(1)
    runs = [nelder_mead(score, corners + (random.normal(0, pitch * .45, 8) if i else 0), pitch * .4, 320) for i in range(tries)]
    return nelder_mead(score, min(runs, key=lambda r: r[1])[0], pitch * .15, 500)


def lit(view, w, h):
    """White and yellow light has red and green in it; blue, red and green fields lack one."""
    cell = view.reshape(h, 14, w, 14, 3).mean((1, 3))
    key = np.minimum(cell[..., 0], cell[..., 1])
    counts, edges = np.histogram(key, 64)
    middle, below, total = (edges[1:] + edges[:-1]) / 2, np.cumsum(counts), counts.sum()
    moment = np.cumsum(counts * middle)
    spread = (moment[-1] * below / total - moment) ** 2 / np.maximum(below * (total - below), 1)
    return key > middle[np.argmax(spread[:-1])]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("photo")
    ap.add_argument("columns", type=int)
    ap.add_argument("rows", type=int)
    ap.add_argument("corners", nargs=4)
    ap.add_argument("--view", required=True)
    o = ap.parse_args()
    w, h = o.columns, o.rows
    corners = np.array([p.split(",") for p in o.corners], float).ravel()
    image = np.asarray(Image.open(o.photo).convert("RGB"), float)
    corners, value = fit(image, corners, w, h)
    x, y = np.meshgrid((np.arange(w * 14) + .5) / 14, (np.arange(h * 14) + .5) / 14)
    view = sample(image, corners, w, h, x, y)
    Image.fromarray(np.clip(view, 0, 255).astype("uint8")).save(o.view)
    print("corners", corners.round(1).tolist(), "score", round(float(-value), 2))
    for row in lit(view, w, h):
        print("".join("#" if dot else "." for dot in row))


if __name__ == "__main__":
    main()
