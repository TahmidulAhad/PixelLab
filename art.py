# art.py
# Pixel Lab — generative art.
#
# Every pattern is drawn ONLY with the 3 algorithms from
# algorithms.py (DDA line, Bresenham line/circle, Midpoint circle).
# No direct pixel math — a circle is always a call to
# bresenham_circle / midpoint_circle, a line is always a call to
# dda_line / bresenham_line. We only move the results around
# (translate a circle to a new centre, rotate a point).
#
# Each pattern function returns (points, breakdown):
#   points    = list of (x, y) pixels of the whole artwork
#   breakdown = {"DDA line": n, "Bresenham line": n,
#                "Bresenham circle": n, "Midpoint circle": n}
#               how many pixels each algorithm contributed

import math

from algorithms import dda_line, bresenham_line, bresenham_circle, midpoint_circle


def _draw_line(x1, y1, x2, y2, algo, points, breakdown):
    """Draw one line with the chosen algorithm, count its pixels."""
    if algo == "dda":
        pts, _ = dda_line(x1, y1, x2, y2)
        breakdown["DDA line"] += len(pts)
    else:
        pts, _ = bresenham_line(x1, y1, x2, y2)
        breakdown["Bresenham line"] += len(pts)
    points.extend(pts)


def _draw_circle(cx, cy, radius, algo, points, breakdown):
    """Draw one circle (centred at cx, cy) with the chosen algorithm."""
    if radius <= 0:
        return
    if algo == "midpoint":
        pts, _ = midpoint_circle(radius)
        breakdown["Midpoint circle"] += len(pts)
    else:
        pts, _ = bresenham_circle(radius)
        breakdown["Bresenham circle"] += len(pts)
    # move the circle from the origin to its centre
    for (x, y) in pts:
        points.append((x + cx, y + cy))


def _empty_breakdown():
    return {"DDA line": 0, "Bresenham line": 0,
            "Bresenham circle": 0, "Midpoint circle": 0}


def _polar(angle_deg, radius):
    """A point at angle (degrees) and distance from the centre."""
    a = math.radians(angle_deg)
    return round(radius * math.cos(a)), round(radius * math.sin(a))


# ------------------------------------------------------------------
# Mandala — concentric circles + radial lines + small ring circles
# ------------------------------------------------------------------
def mandala(radius=16, rings=3, spokes=8, rotation=0,
            line_algo="bresenham", circle_algo="bresenham"):
    points = []
    breakdown = _empty_breakdown()

    # concentric circles, evenly spaced
    for i in range(1, rings + 1):
        r = max(1, round(radius * i / rings))
        _draw_circle(0, 0, r, circle_algo, points, breakdown)

    # radial lines (spokes) from the centre to the outer circle
    for i in range(spokes):
        angle = rotation + i * 360 / spokes
        ex, ey = _polar(angle, radius)
        _draw_line(0, 0, ex, ey, line_algo, points, breakdown)

        # a small ring circle where each spoke ends
        _draw_circle(ex, ey, max(1, radius // 8), circle_algo,
                     points, breakdown)

    return points, breakdown


# ------------------------------------------------------------------
# Spirograph — small circles placed along a big circular path
# ------------------------------------------------------------------
def spirograph(radius=16, circles=12, small_radius=4, rotation=0,
               line_algo="bresenham", circle_algo="bresenham"):
    points = []
    breakdown = _empty_breakdown()

    # the big outer circle (the path)
    _draw_circle(0, 0, radius, circle_algo, points, breakdown)

    # small circles along the path, like a flower's petals
    for i in range(circles):
        angle = rotation + i * 360 / circles
        cx, cy = _polar(angle, radius)
        _draw_circle(cx, cy, small_radius, circle_algo, points, breakdown)

    # connect the small circles' centres with lines
    for i in range(circles):
        a1 = rotation + i * 360 / circles
        a2 = rotation + (i + 1) * 360 / circles
        x1, y1 = _polar(a1, radius)
        x2, y2 = _polar(a2, radius)
        _draw_line(x1, y1, x2, y2, line_algo, points, breakdown)

    return points, breakdown


# ------------------------------------------------------------------
# Star — lines from the centre to the points, then the star shape
# ------------------------------------------------------------------
def star(points_count=5, radius=16, rotation=90,
         line_algo="bresenham", circle_algo="bresenham"):
    points = []
    breakdown = _empty_breakdown()

    # outer points of the star
    outer = []
    for i in range(points_count):
        angle = rotation + i * 360 / points_count
        outer.append(_polar(angle, radius))
    # inner points (halfway in, between the outer ones)
    inner = []
    for i in range(points_count):
        angle = rotation + (i + 0.5) * 360 / points_count
        inner.append(_polar(angle, radius // 2))

    # lines from the centre to every outer point
    for (ex, ey) in outer:
        _draw_line(0, 0, ex, ey, line_algo, points, breakdown)

    # the star outline: outer-inner-outer-inner ...
    ring = []
    for i in range(points_count):
        ring.append(outer[i])
        ring.append(inner[i])
    for i in range(len(ring)):
        x1, y1 = ring[i]
        x2, y2 = ring[(i + 1) % len(ring)]
        _draw_line(x1, y1, x2, y2, line_algo, points, breakdown)

    # a small circle in the middle
    _draw_circle(0, 0, max(1, radius // 4), circle_algo, points, breakdown)

    return points, breakdown


# ------------------------------------------------------------------
# Flower — petal circles around the centre + radial lines
# ------------------------------------------------------------------
def flower(petals=6, radius=16, rotation=0,
           line_algo="bresenham", circle_algo="bresenham"):
    points = []
    breakdown = _empty_breakdown()

    # centre circle
    _draw_circle(0, 0, max(1, radius // 4), circle_algo, points, breakdown)

    # each petal is a circle sitting on the big circle
    petal_r = max(2, radius // 2)
    for i in range(petals):
        angle = rotation + i * 360 / petals
        cx, cy = _polar(angle, radius - petal_r)
        _draw_circle(cx, cy, petal_r, circle_algo, points, breakdown)
        # a line from the centre to the petal tip
        tx, ty = _polar(angle, radius)
        _draw_line(0, 0, tx, ty, line_algo, points, breakdown)

    return points, breakdown


# All patterns in one place, for the menu in main.py
PATTERNS = {
    "1": ("Mandala", mandala),
    "2": ("Spirograph", spirograph),
    "3": ("Star", star),
    "4": ("Flower", flower),
}
