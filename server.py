# server.py
# Pixel Lab — one command runs the whole project:
#
#     python3 server.py
#
# Then open http://localhost:5000 in a browser.
#
# The Flask server does two jobs:
#   1. It serves the web page (index.html, style.css, app.js).
#   2. It runs the Python algorithms (algorithms.py, art.py) and
#      sends the pixels to the page as JSON.
#
# The browser never computes pixels itself. It asks the server
# ("draw this line"), the server runs the Python code, and sends
# the pixels back. That is the connection: HTML page in front,
# Python code in the background.
#
# Only stdlib + Flask are needed to run the server.
# (matplotlib is only needed for main.py, the standalone version.)

from flask import Flask, jsonify, request, send_from_directory

from algorithms import (dda_line, bresenham_line, bresenham_circle,
                        midpoint_circle, line_error, circle_error)
from art import mandala, spirograph, star, flower

app = Flask(__name__)


# ------------------------------------------------------------------
# The web page (the same files as index.html, style.css, app.js)
# ------------------------------------------------------------------
@app.route("/")
def home():
    # The main page.
    return send_from_directory(".", "index.html")


@app.route("/<name>")
def static_file(name):
    # The page's files: style.css, app.js, algorithms.js, art.js.
    # (algorithms.js / art.js are the built-in engine the page uses
    # when the server is not available, e.g. on GitHub Pages.)
    if name in ("style.css", "app.js", "algorithms.js", "art.js"):
        return send_from_directory(".", name)
    return "not found", 404


# ------------------------------------------------------------------
# Small helpers: read numbers and words from the URL
# ------------------------------------------------------------------
def _int(name, default, lo, hi):
    # Read a whole number from the URL (?x1=0). If it is missing
    # or not a number, use the default. Keep it inside lo..hi.
    try:
        value = int(request.args.get(name, default))
    except (TypeError, ValueError):
        value = default
    if value < lo:
        value = lo
    if value > hi:
        value = hi
    return value


def _text(name, default, allowed):
    # Read a word from the URL (?algo=dda). If it is not one of
    # the allowed words, use the default.
    value = request.args.get(name, default)
    if value in allowed:
        return value
    return default


def _steps(table):
    # (step, x, y, p) -> {"n": step, "x": x, "y": y, "p": p}
    # p is None for DDA (it has no decision parameter).
    steps = []
    for (s, x, y, p) in table:
        steps.append({"n": s, "x": x, "y": y, "p": p})
    return steps


def _points(points):
    # (x, y) -> [x, y] (JSON has no tuples, only lists).
    out = []
    for (x, y) in points:
        out.append([x, y])
    return out


# ------------------------------------------------------------------
# API: one line — /api/line?algo=dda|bresenham&x1&y1&x2&y2
# ------------------------------------------------------------------
@app.route("/api/line")
def api_line():
    algo = _text("algo", "bresenham", ["dda", "bresenham"])
    x1 = _int("x1", 0, -30, 30)
    y1 = _int("y1", 0, -30, 30)
    x2 = _int("x2", 8, -30, 30)
    y2 = _int("y2", 3, -30, 30)

    if algo == "dda":
        points, table = dda_line(x1, y1, x2, y2)
        # DDA moves by a fixed amount each step — work it out once.
        steps_count = int(max(abs(x2 - x1), abs(y2 - y1)))
        if steps_count == 0:
            x_inc = 0
            y_inc = 0
        else:
            x_inc = (x2 - x1) / steps_count
            y_inc = (y2 - y1) / steps_count
        # Each step also carries the exact float position (fx, fy),
        # before rounding — the Learn page shows it.
        steps = []
        for (s, x, y, p) in table:
            steps.append({"n": s, "x": x, "y": y, "p": p,
                          "fx": round(x1 + s * x_inc, 4),
                          "fy": round(y1 + s * y_inc, 4)})
        data = {"points": _points(points), "steps": steps,
                "x_inc": x_inc, "y_inc": y_inc}
    else:
        points, table = bresenham_line(x1, y1, x2, y2)
        data = {"points": _points(points), "steps": _steps(table),
                "x_inc": None, "y_inc": None}

    # How far is each pixel from the true straight line?
    errors = []
    for (px, py) in points:
        errors.append(round(line_error(px, py, x1, y1, x2, y2), 4))
    data["errors"] = errors
    return jsonify(data)


# ------------------------------------------------------------------
# API: one circle — /api/circle?algo=bresenham|midpoint&r=8
# ------------------------------------------------------------------
@app.route("/api/circle")
def api_circle():
    algo = _text("algo", "bresenham", ["bresenham", "midpoint"])
    r = _int("r", 8, 1, 30)
    if algo == "midpoint":
        points, table = midpoint_circle(r)
    else:
        points, table = bresenham_circle(r)

    # How far is each pixel from the true circle?
    errors = []
    for (px, py) in points:
        errors.append(round(circle_error(px, py, r), 4))
    return jsonify({"points": _points(points),
                    "steps": _steps(table),
                    "errors": errors})


# ------------------------------------------------------------------
# API: one artwork — /api/art?pattern=...&count&radius&rotation
#                     &line_algo&circle_algo
# ------------------------------------------------------------------
@app.route("/api/art")
def api_art():
    pattern = _text("pattern", "mandala",
                    ["mandala", "spirograph", "star", "flower"])
    count = _int("count", 8, 1, 24)
    radius = _int("radius", 16, 1, 30)
    rotation = _int("rotation", 0, 0, 360)
    line_algo = _text("line_algo", "bresenham", ["dda", "bresenham"])
    circle_algo = _text("circle_algo", "bresenham",
                        ["bresenham", "midpoint"])

    # "count" means something different for each pattern —
    # spokes for a mandala, circles for a spirograph,
    # points for a star, petals for a flower.
    if pattern == "mandala":
        points, breakdown = mandala(radius=radius, rings=3,
                                    spokes=count, rotation=rotation,
                                    line_algo=line_algo,
                                    circle_algo=circle_algo)
    elif pattern == "spirograph":
        points, breakdown = spirograph(radius=radius, circles=count,
                                       small_radius=max(2, radius // 4),
                                       rotation=rotation,
                                       line_algo=line_algo,
                                       circle_algo=circle_algo)
    elif pattern == "star":
        points, breakdown = star(points_count=count, radius=radius,
                                 rotation=rotation, line_algo=line_algo,
                                 circle_algo=circle_algo)
    else:
        points, breakdown = flower(petals=count, radius=radius,
                                   rotation=rotation, line_algo=line_algo,
                                   circle_algo=circle_algo)

    return jsonify({"points": _points(points), "breakdown": breakdown})


# ------------------------------------------------------------------
# API: a freehand stroke — POST /api/stroke
#   {"points": [[x, y], ...], "algo": "dda" | "bresenham"}
# The browser sends the mouse stroke; the server redraws it with
# the chosen line algorithm and sends the pixels back.
# ------------------------------------------------------------------
@app.route("/api/stroke", methods=["POST"])
def api_stroke():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "send JSON: {\"points\": [[x, y], ...], \"algo\": \"dda\" or \"bresenham\"}"}), 400
    algo = data.get("algo", "bresenham")
    if algo not in ("dda", "bresenham"):
        algo = "bresenham"

    # Keep only real [x, y] pairs, at most 500 points.
    # The canvas shows world x and y from -35 to 35.
    stroke = []
    raw = data.get("points", [])
    for p in raw:
        if len(stroke) >= 500:
            break
        if isinstance(p, list) and len(p) == 2:
            try:
                x = int(p[0])
                y = int(p[1])
            except (TypeError, ValueError):
                continue
            if x < -35:
                x = -35
            if x > 35:
                x = 35
            if y < -35:
                y = -35
            if y > 35:
                y = 35
            stroke.append((x, y))

    if len(stroke) < 2:
        return jsonify({"points": _points(stroke), "breakdown": {}})

    # Connect every two neighbours with the chosen line algorithm.
    points = []
    breakdown = {"DDA line": 0, "Bresenham line": 0}
    for i in range(len(stroke) - 1):
        x1, y1 = stroke[i]
        x2, y2 = stroke[i + 1]
        if algo == "dda":
            seg, _ = dda_line(x1, y1, x2, y2)
            breakdown["DDA line"] += len(seg)
        else:
            seg, _ = bresenham_line(x1, y1, x2, y2)
            breakdown["Bresenham line"] += len(seg)
        for (px, py) in seg:
            points.append((px, py))
    return jsonify({"points": _points(points), "breakdown": breakdown})


# ------------------------------------------------------------------
# Run the server: python3 server.py
# ------------------------------------------------------------------
if __name__ == "__main__":
    print("Pixel Lab is running — open in a browser:")
    print("http://localhost:5000")
    print("Press Ctrl+C to stop.")
    app.run(host="127.0.0.1", port=5000, debug=False)
