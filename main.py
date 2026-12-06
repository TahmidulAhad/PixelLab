# main.py
# Pixel Lab — run it with:  python3 main.py
# (first install matplotlib:  pip install -r requirements.txt)
#
# A simple text menu. Pick a mode (1-4), answer the questions,
# and a matplotlib window opens with the drawing.
# The Learn mode also prints a step-by-step table to the console.

import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation

from algorithms import (dda_line, bresenham_line, bresenham_circle,
                        midpoint_circle, line_error, circle_error)
from art import PATTERNS


# ------------------------------------------------------------------
# Small helpers
# ------------------------------------------------------------------
def _plot_points(ax, points, color="blue", size=15, label=None):
    """Scatter a list of (x, y) pixels on one axes."""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    ax.scatter(xs, ys, color=color, s=size, label=label)
    ax.set_aspect("equal")
    ax.grid(True)


def _ask(prompt, default):
    """Ask with input(); empty answer means the default value."""
    try:
        answer = input(f"{prompt} [{default}]: ").strip()
    except (EOFError, KeyboardInterrupt):
        print()
        raise SystemExit
    return int(answer) if answer else default


def _ask_text(prompt, default):
    try:
        answer = input(f"{prompt} [{default}]: ").strip()
    except (EOFError, KeyboardInterrupt):
        print()
        raise SystemExit
    return answer if answer else default


# ------------------------------------------------------------------
# Mode 1 — Create (art): pick a pattern, set parameters, draw it
# ------------------------------------------------------------------
def mode_create(pattern="1", count=8, radius=16, rotation=0,
                line_algo="bresenham", circle_algo="bresenham"):
    name, func = PATTERNS[pattern]

    # each pattern uses "count" differently — see art.py
    if name == "Mandala":
        points, breakdown = func(radius=radius, rings=3, spokes=count,
                                 rotation=rotation,
                                 line_algo=line_algo,
                                 circle_algo=circle_algo)
    elif name == "Spirograph":
        points, breakdown = func(radius=radius, circles=count,
                                 small_radius=max(2, radius // 4),
                                 rotation=rotation,
                                 line_algo=line_algo,
                                 circle_algo=circle_algo)
    elif name == "Star":
        points, breakdown = func(points_count=count, radius=radius,
                                 rotation=rotation,
                                 line_algo=line_algo,
                                 circle_algo=circle_algo)
    else:  # Flower
        points, breakdown = func(petals=count, radius=radius,
                                 rotation=rotation,
                                 line_algo=line_algo,
                                 circle_algo=circle_algo)

    print(f"\n{name}: {len(points)} pixels drawn "
          f"({len(set(points))} unique)")
    print("Pixel breakdown (which algorithm drew how many):")
    for algo, n in breakdown.items():
        if n:
            print(f"  {algo}: {n}")

    fig, ax = plt.subplots()
    _plot_points(ax, points, color="teal", size=12)
    ax.set_title(f"{name} — drawn only with DDA, Bresenham, Midpoint")
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    return fig


def run_create():
    print("\n--- Create (art) ---")
    print("Patterns: 1 Mandala | 2 Spirograph | 3 Star | 4 Flower")
    pattern = _ask_text("Pattern number", "1")
    if pattern not in PATTERNS:
        pattern = "1"
    count = _ask("Petals / spokes / points", 8)
    radius = _ask("Radius", 16)
    rotation = _ask("Rotation (degrees)", 0)
    line_algo = _ask_text("Line algorithm (dda / bresenham)", "bresenham")
    circle_algo = _ask_text("Circle algorithm (bresenham / midpoint)",
                            "bresenham")
    fig = mode_create(pattern, count, radius, rotation,
                      line_algo, circle_algo)
    plt.show()
    return fig


# ------------------------------------------------------------------
# Mode 2 — Compare: same shape, two algorithms, side by side
# ------------------------------------------------------------------
def mode_compare(kind="line", x1=0, y1=0, x2=8, y2=3, radius=8):
    if kind == "line":
        pts_a, _ = dda_line(x1, y1, x2, y2)
        pts_b, _ = bresenham_line(x1, y1, x2, y2)
        label_a, label_b = "DDA", "Bresenham"
        title = f"Line ({x1},{y1}) to ({x2},{y2})"
    else:
        pts_a, _ = bresenham_circle(radius)
        pts_b, _ = midpoint_circle(radius)
        label_a, label_b = "Bresenham Circle", "Midpoint Circle"
        title = f"Circle, radius {radius}"

    set_a, set_b = set(pts_a), set(pts_b)
    both = sorted(set_a & set_b)
    only_a = sorted(set_a - set_b)
    only_b = sorted(set_b - set_a)

    print(f"\n{title}")
    print(f"  {label_a}: {len(pts_a)} pixels ({len(set_a)} unique)")
    print(f"  {label_b}: {len(pts_b)} pixels ({len(set_b)} unique)")
    print(f"  Same pixels: {len(both)}, "
          f"only {label_a}: {len(only_a)}, only {label_b}: {len(only_b)}")

    fig, axes = plt.subplots(1, 3, figsize=(12, 4))
    _plot_points(axes[0], pts_a, color="blue")
    axes[0].set_title(label_a)
    _plot_points(axes[1], pts_b, color="orange")
    axes[1].set_title(label_b)
    # overlap panel: green = in both, blue = only A, red = only B
    _plot_points(axes[2], both, color="green", size=25)
    _plot_points(axes[2], only_a, color="blue", size=25)
    _plot_points(axes[2], only_b, color="red", size=25)
    axes[2].set_title("Overlap (green = both)")
    fig.suptitle(title)
    return fig


def run_compare():
    print("\n--- Compare (tulona) ---")
    kind = _ask_text("Compare a line or a circle? (line / circle)", "line")
    if kind == "line":
        x1 = _ask("x1", 0)
        y1 = _ask("y1", 0)
        x2 = _ask("x2", 8)
        y2 = _ask("y2", 3)
        fig = mode_compare("line", x1, y1, x2, y2)
    else:
        radius = _ask("Radius", 8)
        fig = mode_compare("circle", radius=radius)
    plt.show()
    return fig


# ------------------------------------------------------------------
# Mode 3 — Error Lens: how far is each pixel from the true curve?
# ------------------------------------------------------------------
def mode_error(kind="line", x1=0, y1=0, x2=8, y2=3, radius=8,
               algo="bresenham"):
    if kind == "line":
        if algo == "dda":
            pts, _ = dda_line(x1, y1, x2, y2)
            label = "DDA line"
        else:
            pts, _ = bresenham_line(x1, y1, x2, y2)
            label = "Bresenham line"
        errors = [line_error(px, py, x1, y1, x2, y2) for (px, py) in pts]
        title = f"Error Lens — {label} ({x1},{y1}) to ({x2},{y2})"
    else:
        if algo == "midpoint":
            pts, _ = midpoint_circle(radius)
            label = "Midpoint circle"
        else:
            pts, _ = bresenham_circle(radius)
            label = "Bresenham circle"
        errors = [circle_error(px, py, radius) for (px, py) in pts]
        title = f"Error Lens — {label}, radius {radius}"

    # green = almost perfect, orange = a little off, red = most off
    colors = ["green" if e < 0.25 else "orange" if e < 0.5 else "red"
              for e in errors]
    print(f"\n{title}")
    print(f"  Pixels: {len(pts)}, "
          f"max error: {max(errors):.3f}, avg error: "
          f"{sum(errors) / len(errors):.3f}")
    print("  (error is measured in pixels — 0 means exactly on the "
          "true curve)")

    fig, ax = plt.subplots()
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    ax.scatter(xs, ys, c=colors, s=40)
    ax.set_aspect("equal")
    ax.grid(True)
    ax.set_title(title + "\n(green < 0.25, orange < 0.5, red >= 0.5)")
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    return fig


def run_error():
    print("\n--- Error Lens ---")
    kind = _ask_text("Line or circle? (line / circle)", "line")
    algo = _ask_text("Algorithm (dda / bresenham / midpoint)", "bresenham")
    if kind == "line":
        x1 = _ask("x1", 0)
        y1 = _ask("y1", 0)
        x2 = _ask("x2", 8)
        y2 = _ask("y2", 3)
        fig = mode_error("line", x1, y1, x2, y2, algo=algo)
    else:
        radius = _ask("Radius", 8)
        fig = mode_error("circle", radius=radius, algo=algo)
    plt.show()
    return fig


# ------------------------------------------------------------------
# Mode 4 — Learn: watch the algorithm draw pixel by pixel,
#           and read the step table in the console.
# ------------------------------------------------------------------
def _explain_line_step(prev, cur, p):
    """One simple line explaining what happened in this step."""
    if prev is None:
        return "starting point"
    if cur[1] > prev[1]:
        return "p >= 0, so y went up by 1"
    return "p < 0, so y stayed the same"


def _explain_circle_step(prev, cur, p):
    if prev is None:
        return "starting point"
    if cur[1] < prev[1]:
        return "d/p >= 0, so y went down by 1"
    return "d/p < 0, so y stayed the same"


def print_step_table(points, table, algo_name, explain):
    """Print the step table: step | x | y | p | what happened."""
    print(f"\nStep table — {algo_name} ({len(points)} pixels)")
    print(f"{'step':>4} | {'x':>3} | {'y':>3} | {'p':>5} | what happened")
    print("-" * 60)
    prev = None
    for (step, x, y, p) in table:
        p_text = "-" if p is None else str(p)
        print(f"{step:>4} | {x:>3} | {y:>3} | {p_text:>5} | "
              f"{explain(prev, (x, y), p)}")
        prev = (x, y)


def mode_learn(algo="bresenham", kind="line",
               x1=0, y1=0, x2=8, y2=3, radius=5):
    if kind == "line":
        if algo == "dda":
            points, table = dda_line(x1, y1, x2, y2)
            name = f"DDA line ({x1},{y1}) to ({x2},{y2})"
            explain = lambda prev, cur, p: (
                "starting point" if prev is None
                else "moved by (x_inc, y_inc), then rounded")
        else:
            points, table = bresenham_line(x1, y1, x2, y2)
            name = f"Bresenham line ({x1},{y1}) to ({x2},{y2})"
            explain = _explain_line_step
    else:
        if algo == "midpoint":
            points, table = midpoint_circle(radius)
            name = f"Midpoint circle, radius {radius}"
        else:
            points, table = bresenham_circle(radius)
            name = f"Bresenham circle, radius {radius}"
        explain = _explain_circle_step

    print_step_table(points, table, name, explain)

    # animation: one new pixel per frame
    fig, ax = plt.subplots()
    ax.set_aspect("equal")
    ax.grid(True)
    ax.set_title(f"Learn — {name}")
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    ax.set_xlim(min(xs) - 1, max(xs) + 1)
    ax.set_ylim(min(ys) - 1, max(ys) + 1)
    scat = ax.scatter([], [], color="blue", s=40)

    def update(frame):
        shown = points[:frame + 1]
        scat.set_offsets(shown)
        ax.set_title(f"Learn — {name}  (step {frame + 1}/{len(points)})")
        return (scat,)

    anim = FuncAnimation(fig, update, frames=len(points),
                         interval=400, repeat=False)
    return fig, anim, update


def run_learn():
    print("\n--- Learn (shekho) ---")
    kind = _ask_text("Line or circle? (line / circle)", "line")
    if kind == "line":
        algo = _ask_text("Algorithm (dda / bresenham)", "bresenham")
        x1 = _ask("x1", 0)
        y1 = _ask("y1", 0)
        x2 = _ask("x2", 8)
        y2 = _ask("y2", 3)
        fig, anim, _ = mode_learn(algo, "line", x1, y1, x2, y2)
    else:
        algo = _ask_text("Algorithm (bresenham / midpoint)", "midpoint")
        radius = _ask("Radius", 5)
        fig, anim, _ = mode_learn(algo, "circle", radius=radius)
    # keep the animation alive until the window is closed
    _LIVE_ANIMATIONS.append(anim)
    # draw one frame now, so the animation counts as rendered
    # (without this, headless backends warn when it is deleted)
    fig.canvas.draw()
    plt.show()
    return fig, anim


# Animations must stay referenced, or matplotlib deletes them
# before the window even opens.
_LIVE_ANIMATIONS = []


# ------------------------------------------------------------------
# Menu
# ------------------------------------------------------------------
def main():
    print("=" * 50)
    print("Pixel Lab — DDA, Bresenham, Midpoint Circle")
    print("Computer Graphics lab project (Python + matplotlib)")
    print("=" * 50)
    print("1. Create (art) — Mandala, Spirograph, Star, Flower")
    print("2. Compare (tulona) — same shape, two algorithms")
    print("3. Error Lens — how far is each pixel from the truth?")
    print("4. Learn (shekho) — watch it draw, step by step")
    print("0. Exit")

    while True:
        choice = _ask_text("\nPick a mode (0-4)", "1")
        if choice == "0":
            print("Bye!")
            break
        elif choice == "1":
            run_create()
        elif choice == "2":
            run_compare()
        elif choice == "3":
            run_error()
        elif choice == "4":
            run_learn()
        else:
            print("Please pick 0, 1, 2, 3 or 4.")


if __name__ == "__main__":
    main()
