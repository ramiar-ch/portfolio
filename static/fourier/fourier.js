// @ts-check

/**
 * @param {number} n
 * @param {number} x
 */
export function partialSum(n, x) {
  let sum = 0;
  for (let k = 1; k <= n; k++) sum += Math.sin((2 * k - 1) * x) / (2 * k - 1);
  return (4 / Math.PI) * sum;
}

/**
 * @param {number} n
 * @param {{ width: number, height: number, amplitude: number, steps?: number }} size
 */
export function curvePath(n, { width, height, amplitude, steps = 1000 }) {
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const y = height / 2 - amplitude * partialSum(n, (2 * i / steps - 1) * Math.PI);
    return `${(i / steps * width).toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${points.join('L')}`;
}
