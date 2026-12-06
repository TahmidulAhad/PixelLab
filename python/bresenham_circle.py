import matplotlib.pyplot as plt

def bresenham_circle(radius):

    x = 0
    y = radius
    d = 3 - 2 * radius

    points = []

    while x <= y:

        # Add all 8 symmetric points
        points.extend([
            (x, y),
            (y, x),
            (-x, y),
            (-y, x),
            (x, -y),
            (y, -x),
            (-x, -y),
            (-y, -x)
        ])

        if d < 0:
            d = d + 4*x + 6

        else:
            d = d + 4*(x-y) + 10
            y = y - 1

        x = x + 1

    return points


# Input radius
radius = 8

# Calculate circle points
circle_points = bresenham_circle(radius)

# Print circle points
print("Circle Points:")

for point in circle_points:
    print(point)


# Separate X and Y coordinates
X = [point[0] for point in circle_points]
Y = [point[1] for point in circle_points]

# Draw circle
plt.scatter(X, Y, color='blue', s=15)
plt.title("Bresenham Circle Drawing Algorithm")
plt.xlabel("X-axis")
plt.ylabel("Y-axis")
plt.grid()



plt.axis("equal")
plt.show()
