export interface LorenzParams {
  sigma: number;
  rho: number;
  beta: number;
}

export const LORENZ: LorenzParams = { sigma: 10, rho: 28, beta: 8 / 3 };

export type Vec3 = [number, number, number];

export function derivative([x, y, z]: Readonly<Vec3>, { sigma, rho, beta }: LorenzParams = LORENZ): Vec3 {
  return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];
}

export function rk4Step(state: Readonly<Vec3>, h: number, params: LorenzParams = LORENZ): Vec3 {
  const at = (k: Readonly<Vec3>, scale: number): Vec3 => [
    state[0] + k[0] * scale,
    state[1] + k[1] * scale,
    state[2] + k[2] * scale,
  ];
  const k1 = derivative(state, params);
  const k2 = derivative(at(k1, h / 2), params);
  const k3 = derivative(at(k2, h / 2), params);
  const k4 = derivative(at(k3, h), params);
  return [
    state[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    state[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    state[2] + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
  ];
}
