export interface BannerArt {
  name: string;
  variants: readonly (readonly string[])[];
}

export function widthOf(lines: readonly string[]): number {
  return lines.reduce((width, line) => Math.max(width, [...line].length), 0);
}

export function bannerVariants(art: BannerArt): string[][] {
  const words = art.name.split(/\s+/).filter((word) => word !== '');
  const candidates = [...art.variants, [words.join(' ')], words]
    .map((lines) => lines.map((line) => line.trimEnd()).filter((line, i, all) => line !== '' || (i > 0 && i < all.length - 1)))
    .filter((lines) => lines.length > 0);
  return candidates.filter((lines, i) => candidates.findIndex((other) => other.join('\n') === lines.join('\n')) === i);
}

export function stackWords(words: string[][]): string[] {
  const width = Math.max(...words.map(widthOf));
  return words.flatMap((lines) => {
    const inset = ' '.repeat(Math.floor((width - widthOf(lines)) / 2));
    return lines.map((line) => inset + line);
  });
}

export function fitBanner(art: BannerArt, columns: number): string[] | undefined {
  return bannerVariants(art).find((lines) => widthOf(lines) <= columns);
}
