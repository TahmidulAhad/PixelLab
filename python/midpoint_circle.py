# Midpoint_Circle_Algorithm
import matplotlib.pyplot as plt

r = 5
x = 0
y = r
p = 1 - r

X = []
Y = []

while x <= y:

    X.extend([x, -x, x, -x, y, -y, y, -y])
    Y.extend([y, y, -y, -y, x, x, -x, -x])

    if p < 0:
        p = p + 2*x + 3
    else:
        p = p + 2*(x-y) + 5
        y = y - 1

    x = x + 1

plt.scatter(X, Y)
plt.title("Midpoint Circle Algorithm")
plt.xlabel("X-axis")
plt.ylabel("Y-axis")
plt.grid()
plt.axis("equal")
plt.show()
