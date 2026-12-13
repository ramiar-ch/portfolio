# Fourier epicycles

Any closed curve in the plane can be drawn by a chain of rotating circles. Treat the plane as the complex numbers and sample the curve at N points z_0, ..., z_(N-1). The discrete Fourier transform turns the samples into N coefficients

```
c_k = (1/N) * sum over n of
      z_n * e^(-2 pi i k n / N)
```

and the samples come back exactly from

```
z_n = sum over k of
      c_k * e^(2 pi i k n / N)

for -N/2 <= k < N/2
```

Each term is a point moving round a circle. Its radius is |c_k|, its starting angle is arg(c_k), and it makes k turns per period, clockwise when k is negative. Adding the terms means putting the centre of each circle on the rim of the one before. The tip of the last circle traces the curve.

Here the curve is the initials "RC", sampled at N = 512 points. The path includes the pen-up jumps between the letters, where the trail is not inked. The circles are chained from largest to smallest, so the first few arms set the overall shape and the small ones sharpen the corners.

**One interesting fact.** This is the mechanism of Ptolemy's model of the planets, which carried each planet on a small circle (the epicycle) riding on a large one (the deferent). A sum of enough circles can approximate *any* continuous closed path, so a model built from epicycles could have been tuned to fit any orbit at all. Fitting the observations well was never evidence that the circles were real.
