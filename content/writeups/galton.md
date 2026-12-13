# Galton board

A ball falls through n = 12 rows of pegs. At each peg it goes left or right with probability 1/2, independently of every other peg. The bin it lands in is the number of right turns K, so

```
P(K = k) = C(n, k) / 2^n

for k = 0, 1, ..., n
```

This is the binomial distribution with mean n/2 = 6 and variance n/4 = 3.

Two limits are at work. As more balls fall, the law of large numbers makes the proportion in each bin converge to its binomial probability. Separately, the de Moivre–Laplace theorem, the earliest case of the central limit theorem, says that for large n the binomial is close to a normal distribution with the same mean and variance. Once 200 balls have landed, the animation overlays that normal density, scaled by the number of balls N:

```
N * exp(-(k - n/2)^2 / (2 * n/4))
  / sqrt(2 pi * n/4)
```

Even with only 12 rows the two agree well. The middle bin has probability 924/4096 = 0.2256, and the normal density at the mean is 1/sqrt(6 pi) = 0.2303. Because n is fixed, that small gap never closes however many balls fall.

The balls are driven by a seeded random number generator, so every visit replays the same sequence.

**One interesting fact.** Francis Galton built the device in the 1870s and called it a quincunx, after the five-spot pattern on a die that the pegs repeat. The spread of the pile grows like the square root of n, so a board needs four times as many rows to make the bell twice as wide.
