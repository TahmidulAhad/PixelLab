# algorithms.py
# Pixel Lab — the 3 algorithms our ma'am taught us.
# DDA (line), Bresenham (line + circle), Midpoint Circle.
#
# Every function returns (points, steps):
#   points = list of (x, y) pixel positions (integers)
#   steps  = list of (step_no, x, y, p) — one row per step, for the
#            Learn-mode table. p is the decision parameter.
#            (For DDA there is no decision parameter, so p is None.)
#
# The code follows our ma'am's original Python code as closely as
# possible — same formulas, same update rules. See python/ folder
# for the original files.

import math


# ------------------------------------------------------------------
# 1. DDA line — Digital Differential Analyzer
#    Same logic as python/dda_line.py, only the points are rounded
#    to integers (a pixel must be a whole number).
# ------------------------------------------------------------------
def dda_line(x1, y1, x2, y2):
    # calculate difference
    dx = x2 - x1
    dy = y2 - y1

    # calculate steps
    steps = int(max(abs(dx), abs(dy)))

    # a single point has no line to draw
    if steps == 0:
        return [(x1, y1)], [(0, x1, y1, None)]

    # increment
    x_inc = dx / steps
    y_inc = dy / steps

    # initialize points
    x = float(x1)
    y = float(y1)

    points = [(round(x), round(y))]
    table = [(0, round(x), round(y), None)]

    for i in range(steps):
        x += x_inc
        y += y_inc
        px = round(x)
        py = round(y)
        points.append((px, py))
        # DDA has no decision parameter, so p is None
        table.append((i + 1, px, py, None))

    return points, table


# ------------------------------------------------------------------
# 2. Bresenham line — integer only, no float, no division.
#    Same logic as python/bresenham_line.py.
#
#    IMPORTANT: ma'am's code only works for ONE case —
#    slope between 0 and 1, and x1 < x2 (left to right).
#    This function works for EVERY line (steep, negative slope,
#    right-to-left, vertical, horizontal) by a simple trick:
#      1. if the line is steep (|dy| > |dx|), swap x and y
#         (turn it on its side),
#      2. if it goes right-to-left, swap the two ends,
#      3. if it goes downwards, flip y (mirror it upwards).
#    Now the line is exactly in ma'am's case, so the SAME loop
#    runs. Then we undo the flips, in reverse order, to put
#    every pixel back in its real place.
#    In ma'am's case the result is IDENTICAL to her code.
# ------------------------------------------------------------------
def bresenham_line(x1, y1, x2, y2):
    # a single point has no line to draw
    if x1 == x2 and y1 == y2:
        return [(x1, y1)], [(0, x1, y1, None)]

    # --- step 1: steep line? swap x and y (transpose) ---
    steep = abs(y2 - y1) > abs(x2 - x1)
    if steep:
        x1, y1 = y1, x1
        x2, y2 = y2, x2

    # --- step 2: right-to-left? swap the two ends ---
    swapped = False
    if x1 > x2:
        x1, x2 = x2, x1
        y1, y2 = y2, y1
        swapped = True

    # --- step 3: going down? flip y (mirror) ---
    y_flip = False
    if y2 < y1:
        y1, y2 = -y1, -y2
        y_flip = True

    # --- now the line is in ma'am's case: 0 <= dy <= dx ---
    dx = x2 - x1
    dy = y2 - y1

    # initialize decision parameter (same as ma'am's code)
    p = 2 * dy - dx

    # initialize points
    x = x1
    y = y1

    # ma'am's exact loop, with the p value of each step saved
    canon_points = [(x, y)]
    canon_p = [p]
    while x < x2:
        # p shown in the table is the value BEFORE the update —
        # the value that decided this step's move
        p_before = p
        x = x + 1

        if p < 0:
            p = p + 2 * dy
        else:
            y = y + 1
            p = p + 2 * dy - 2 * dx

        canon_points.append((x, y))
        canon_p.append(p_before)

    # --- undo the flips, in reverse order ---
    # p travels with its pixel, so the table stays correct
    rows = []
    for i in range(len(canon_points)):
        cx, cy = canon_points[i]
        cp = canon_p[i]
        if y_flip:
            cy = -cy
        if steep:
            cx, cy = cy, cx
        rows.append((cx, cy, cp))

    # if we swapped the ends, the list runs backwards — fix it
    if swapped:
        rows.reverse()

    # split the rows into the pixel list and the step table
    points = []
    table = []
    for i in range(len(rows)):
        px, py, cp = rows[i]
        points.append((px, py))
        table.append((i, px, py, cp))

    return points, table


# ------------------------------------------------------------------
# 3. Bresenham circle — same logic as python/bresenham_circle.py
#    d = 3 - 2*r, 8-way symmetry: one small part of the circle
#    gives all 8 mirror parts at once.
# ------------------------------------------------------------------
def bresenham_circle(radius):
    x = 0
    y = radius
    d = 3 - 2 * radius

    points = []
    table = []  # (round, x, y, d) — d is the value BEFORE the update

    round_no = 0
    while x <= y:
        # Add all 8 symmetric points (same order as ma'am's code)
        points.extend([
            (x, y),
            (y, x),
            (-x, y),
            (-y, x),
            (x, -y),
            (y, -x),
            (-x, -y),
            (-y, -x),
        ])
        table.append((round_no, x, y, d))

        if d < 0:
            d = d + 4 * x + 6
        else:
            d = d + 4 * (x - y) + 10
            y = y - 1

        x = x + 1
        round_no += 1

    return points, table


# ------------------------------------------------------------------
# 4. Midpoint circle — same logic as python/midpoint_circle.py
#    p = 1 - r, 8-way symmetry. Same job as Bresenham circle,
#    only the decision parameter starts and updates differently.
# ------------------------------------------------------------------
def midpoint_circle(radius):
    x = 0
    y = radius
    p = 1 - radius

    points = []
    table = []  # (round, x, y, p) — p is the value BEFORE the update

    round_no = 0
    while x <= y:
        # Add all 8 symmetric points (same set as ma'am's code)
        points.extend([
            (x, y),
            (-x, y),
            (x, -y),
            (-x, -y),
            (y, x),
            (-y, x),
            (y, -x),
            (-y, -x),
        ])
        table.append((round_no, x, y, p))

        if p < 0:
            p = p + 2 * x + 3
        else:
            p = p + 2 * (x - y) + 5
            y = y - 1

        x = x + 1
        round_no += 1

    return points, table


# ------------------------------------------------------------------
# Small helper: the true (mathematical) distance of a pixel from
# a line or a circle. Used by the Error Lens mode.
# ------------------------------------------------------------------
def line_error(px, py, x1, y1, x2, y2):
    """Perpendicular distance of pixel (px, py) from the true line."""
    dx = x2 - x1
    dy = y2 - y1
    length = math.hypot(dx, dy)
    if length == 0:
        return math.hypot(px - x1, py - y1)
    return abs(dy * px - dx * py + x2 * y1 - y2 * x1) / length


def circle_error(px, py, radius):
    """Distance of pixel (px, py) from the true circle of radius r."""
    return abs(math.hypot(px, py) - radius)
