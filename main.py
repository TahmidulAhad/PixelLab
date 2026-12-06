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

# Animations must stay referenced, or matplotlib deletes them
# before the window even opens.
LIVE_ANIMATIONS = []


def ask(prompt, default):
    """Ask a question. Empty answer means the default value."""
    try:
        answer = input(prompt + " [" + str(default) + "]: ").strip()
    except (EOFError, KeyboardInterrupt):
        print()
        raise SystemExit
    if answer == "":
        return default
    return answer


def plot_points(ax, points, color="blue", size=15, label=None):
    """Scatter a list of (x, y) pixels on one axes."""
    xs = []
    ys = []
    for point in points:
        xs.append(point[0])
        ys.append(point[1])
    ax.scatter(xs, ys, color=color, s=size, label=label)
    ax.set_aspect("equal")
    ax.grid(True)


# ------------------------------------------------------------------
# Mode 1 — Create (art): pick a pattern, set parameters, draw it
# ------------------------------------------------------------------
def create_mode():
    print("\n--- Create (art) ---")
    print("Patterns: 1 Mandala | 2 Spirograph | 3 Star | 4 Flower")
    pattern = ask("Pattern number", "1")
    if pattern not in PATTERNS:
        pattern = "1"
    count = int(ask("Petals / spokes / points", 8))
    radius = int(ask("Radius", 16))
    rotation = int(ask("Rotation (degrees)", 0))
    line_algo = ask("Line algorithm (dda / bresenham)", "bresenham")
    circle_algo = ask("Circle algorithm (bresenham / midpoint)",
                      "bresenham")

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

    print("\n" + name + ": " + str(len(points)) + " pixels drawn "
          "(" + str(len(set(points))) + " unique)")
    print("Pixel breakdown (which algorithm drew how many):")
    for algo in breakdown:
        n = breakdown[algo]
        if n:
            print("  " + algo + ": " + str(n))

    fig, ax = plt.subplots()
    plot_points(ax, points, color="teal", size=12)
    ax.set_title(name + " — drawn only with DDA, Bresenham, Midpoint")
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    plt.show()


# ------------------------------------------------------------------
# Mode 2 — Compare: same shape, two algorithms, side by side
# ------------------------------------------------------------------
def compare_mode():
    print("\n--- Compare (tulona) ---")
    kind = ask("Compare a line or a circle? (line / circle)", "line")
    if kind == "line":
        x1 = int(ask("x1", 0))
        y1 = int(ask("y1", 0))
        x2 = int(ask("x2", 8))
        y2 = int(ask("y2", 3))
        pts_a, _ = dda_line(x1, y1, x2, y2)
        pts_b, _ = bresenham_line(x1, y1, x2, y2)
        label_a = "DDA"
        label_b = "Bresenham"
        title = "Line (" + str(x1) + "," + str(y1) + ") to (" \
            + str(x2) + "," + str(y2) + ")"
    else:
        radius = int(ask("Radius", 8))
        pts_a, _ = bresenham_circle(radius)
        pts_b, _ = midpoint_circle(radius)
        label_a = "Bresenham Circle"
        label_b = "Midpoint Circle"
        title = "Circle, radius " + str(radius)

    set_a = set(pts_a)
    set_b = set(pts_b)
    both = sorted(set_a & set_b)
    only_a = sorted(set_a - set_b)
    only_b = sorted(set_b - set_a)

    print("\n" + title)
    print("  " + label_a + ": " + str(len(pts_a)) + " pixels ("
          + str(len(set_a)) + " unique)")
    print("  " + label_b + ": " + str(len(pts_b)) + " pixels ("
          + str(len(set_b)) + " unique)")
    print("  Same pixels: " + str(len(both))
          + ", only " + label_a + ": " + str(len(only_a))
          + ", only " + label_b + ": " + str(len(only_b)))

    fig, axes = plt.subplots(1, 3, figsize=(12, 4))
    plot_points(axes[0], pts_a, color="blue")
    axes[0].set_title(label_a)
    plot_points(axes[1], pts_b, color="orange")
    axes[1].set_title(label_b)
    # overlap panel: green = in both, blue = only A, red = only B
    plot_points(axes[2], both, color="green", size=25)
    plot_points(axes[2], only_a, color="blue", size=25)
    plot_points(axes[2], only_b, color="red", size=25)
    axes[2].set_title("Overlap (green = both)")
    fig.suptitle(title)
    plt.show()


# ------------------------------------------------------------------
# Mode 3 — Error Lens: how far is each pixel from the true curve?
# ------------------------------------------------------------------
def error_mode():
    print("\n--- Error Lens ---")
    kind = ask("Line or circle? (line / circle)", "line")
    algo = ask("Algorithm (dda / bresenham / midpoint)", "bresenham")
    if kind == "line":
        x1 = int(ask("x1", 0))
        y1 = int(ask("y1", 0))
        x2 = int(ask("x2", 8))
        y2 = int(ask("y2", 3))
        if algo == "dda":
            pts, _ = dda_line(x1, y1, x2, y2)
            label = "DDA line"
        else:
            pts, _ = bresenham_line(x1, y1, x2, y2)
            label = "Bresenham line"
        title = "Error Lens — " + label + " (" + str(x1) + "," + str(y1) \
            + ") to (" + str(x2) + "," + str(y2) + ")"
        errors = []
        for point in pts:
            px, py = point
            errors.append(line_error(px, py, x1, y1, x2, y2))
    else:
        radius = int(ask("Radius", 8))
        if algo == "midpoint":
            pts, _ = midpoint_circle(radius)
            label = "Midpoint circle"
        else:
            pts, _ = bresenham_circle(radius)
            label = "Bresenham circle"
        title = "Error Lens — " + label + ", radius " + str(radius)
        errors = []
        for point in pts:
            px, py = point
            errors.append(circle_error(px, py, radius))

    # green = almost perfect, orange = a little off, red = most off
    colors = []
    for e in errors:
        if e < 0.25:
            colors.append("green")
        elif e < 0.5:
            colors.append("orange")
        else:
            colors.append("red")

    print("\n" + title)
    print("  Pixels: " + str(len(pts))
          + ", max error: " + format(max(errors), ".3f")
          + ", avg error: " + format(sum(errors) / len(errors), ".3f"))
    print("  (error is measured in pixels — 0 means exactly on the "
          "true curve)")

    fig, ax = plt.subplots()
    xs = []
    ys = []
    for point in pts:
        xs.append(point[0])
        ys.append(point[1])
    ax.scatter(xs, ys, c=colors, s=40)
    ax.set_aspect("equal")
    ax.grid(True)
    ax.set_title(title + "\n(green < 0.25, orange < 0.5, red >= 0.5)")
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    plt.show()


# ------------------------------------------------------------------
# Mode 4 — Learn: watch the algorithm draw pixel by pixel,
#           and read the step table in the console.
# ------------------------------------------------------------------
def print_step_table(points, table, name, kind):
    """Print the step table: step | x | y | p | what happened."""
    print(f"\nStep table — {name} ({len(points)} pixels)")
    print(f"{'step':>4} | {'x':>3} | {'y':>3} | {'p':>5} | what happened")
    print("-" * 60)
    prev = None
    for row in table:
        step, x, y, p = row
        if p is None:
            p_text = "-"
        else:
            p_text = str(p)
        # one simple line explaining what happened in this step
        if prev is None:
            what = "starting point"
        elif kind == "dda":
            what = "moved by (x_inc, y_inc), then rounded"
        elif kind == "line":
            if y > prev[1]:
                what = "p >= 0, so y went up by 1"
            else:
                what = "p < 0, so y stayed the same"
        else:  # circle
            if y < prev[1]:
                what = "d/p >= 0, so y went down by 1"
            else:
                what = "d/p < 0, so y stayed the same"
        print(f"{step:>4} | {x:>3} | {y:>3} | {p_text:>5} | {what}")
        prev = (x, y)


def learn_mode():
    print("\n--- Learn (shekho) ---")
    kind = ask("Line or circle? (line / circle)", "line")
    if kind == "line":
        algo = ask("Algorithm (dda / bresenham)", "bresenham")
        x1 = int(ask("x1", 0))
        y1 = int(ask("y1", 0))
        x2 = int(ask("x2", 8))
        y2 = int(ask("y2", 3))
        if algo == "dda":
            points, table = dda_line(x1, y1, x2, y2)
            name = "DDA line (" + str(x1) + "," + str(y1) + ") to (" \
                + str(x2) + "," + str(y2) + ")"
            table_kind = "dda"
        else:
            points, table = bresenham_line(x1, y1, x2, y2)
            name = "Bresenham line (" + str(x1) + "," + str(y1) \
                + ") to (" + str(x2) + "," + str(y2) + ")"
            table_kind = "line"
    else:
        algo = ask("Algorithm (bresenham / midpoint)", "midpoint")
        radius = int(ask("Radius", 5))
        if algo == "midpoint":
            points, table = midpoint_circle(radius)
            name = "Midpoint circle, radius " + str(radius)
        else:
            points, table = bresenham_circle(radius)
            name = "Bresenham circle, radius " + str(radius)
        table_kind = "circle"

    print_step_table(points, table, name, table_kind)

    # animation: one new pixel per frame
    fig, ax = plt.subplots()
    ax.set_aspect("equal")
    ax.grid(True)
    ax.set_title("Learn — " + name)
    ax.set_xlabel("X-axis")
    ax.set_ylabel("Y-axis")
    xs = []
    ys = []
    for point in points:
        xs.append(point[0])
        ys.append(point[1])
    ax.set_xlim(min(xs) - 1, max(xs) + 1)
    ax.set_ylim(min(ys) - 1, max(ys) + 1)
    scat = ax.scatter([], [], color="blue", s=40)

    def update(frame):
        shown = points[:frame + 1]
        scat.set_offsets(shown)
        ax.set_title("Learn — " + name + "  (step " + str(frame + 1)
                     + "/" + str(len(points)) + ")")
        return (scat,)

    anim = FuncAnimation(fig, update, frames=len(points),
                         interval=400, repeat=False)
    # keep the animation alive until the window is closed
    LIVE_ANIMATIONS.append(anim)
    # draw one frame now, so the animation counts as rendered
    # (without this, headless backends warn when it is deleted)
    fig.canvas.draw()
    plt.show()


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
        choice = ask("\nPick a mode (0-4)", "1")
        if choice == "0":
            print("Bye!")
            break
        elif choice == "1":
            create_mode()
        elif choice == "2":
            compare_mode()
        elif choice == "3":
            error_mode()
        elif choice == "4":
            learn_mode()
        else:
            print("Please pick 0, 1, 2, 3 or 4.")


if __name__ == "__main__":
    main()
