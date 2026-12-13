# Lorenz attractor

In 1963 the meteorologist Edward Lorenz reduced a model of convection, a fluid heated from below, to three ordinary differential equations:

```
dx/dt = sigma * (y - x)
dy/dt = x * (rho - z) - y
dz/dt = x * y - beta * z

sigma = 10,  rho = 28,  beta = 8/3
```

The system is deterministic, yet its trajectories never settle and never repeat. They are pulled onto a bounded set, the attractor, where they circle one of two unstable fixed points for a while and then switch to the other, in an order that looks random. Two trajectories that start close together separate exponentially fast, so any error in the starting state grows until prediction fails. This is the "butterfly effect".

The animation integrates the equations with the classical fourth-order Runge–Kutta method. Writing the state as u and the right-hand side as f:

```
k1 = f(u)
k2 = f(u + h/2 * k1)
k3 = f(u + h/2 * k2)
k4 = f(u + h * k3)
u_next = u + h/6 * (k1 + 2 k2
                    + 2 k3 + k4)
```

with step h = 0.005. The most recent 20,000 points are projected onto a plane that turns slowly about the z axis, and each character is chosen by how many points fall in its cell, on a logarithmic scale.

**One interesting fact.** The flow shrinks every volume at the constant rate sigma + 1 + beta, about 13.7 per unit time, so the attractor has zero volume. It is not a surface either: its fractal dimension is about 2.06.
