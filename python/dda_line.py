import matplotlib.pyplot as plt
def DDA_algorithm(x1, y1, x2, y2):
    # calculate difference
    dx = x2 - x1
    dy = y2 - y1

  # calculate steps
    steps = int(max(abs(dx), abs(dy)))

  # increment
    x_inc = dx / steps
    y_inc = dy / steps


  # initialize points
    x = float(x1)
    y = float(y1)

  # list of points
    x_pixel = [x]
    y_pixel = [y]

    for _ in range(steps):
      x += x_inc
      y += y_inc
      x_pixel.append(x)
      y_pixel.append(y)

      print("x:",x,"y:",y)

    plt.plot(x_pixel, y_pixel, marker="o", markersize="3")
    plt.title('DDA Algorithm')
    plt.xlabel('x')
    plt.ylabel('y')
    plt.grid()
    plt.show()
    #input

print("Enter the 1st coordinate")
x1=int(input("x1: "))
y1=int(input("y1: "))

print("Enter the 2nd coordinate")

x2=int(input("x2: "))
y2=int(input("y2: "))

DDA_algorithm(x1,y1,x2,y2)
