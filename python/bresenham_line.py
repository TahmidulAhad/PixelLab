import matplotlib.pyplot as plt
def bresenham(x1, y1, x2, y2):

    # calculate difference
    dx=x2-x1
    dy=y2-y1

    # initialize decision parameter
    p=2*dy-dx

    # initialize points
    x=x1
    y=y1

    # list of points
    x_pixel=[x]
    y_pixel=[y]

    while x<x2:

        x=x+1

        if p<0:
            p=p+2*dy

        else:
            y=y+1
            p=p+2*dy-2*dx

        x_pixel.append(x)
        y_pixel.append(y)

        print("Pixel:", x, y)

    # plot the line
    plt.plot(x_pixel, y_pixel, marker="o", markersize="3")
    plt.title('Bresenham Line Drawing Algorithm')
    plt.xlabel('x')
    plt.ylabel('y')
    plt.grid()
    plt.show()

# input

print("Enter the 1st coordinate")

x1 = int(input("x1: "))
y1 = int(input("y1: "))

print("Enter the 2nd coordinate")

x2 = int(input("x2: "))
y2 = int(input("y2: "))

bresenham(x1, y1, x2, y2)
