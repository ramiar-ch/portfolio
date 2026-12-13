import { defineConfig } from 'vitest/config';
import { theme } from './src/core/theme.ts';

const base = '/portfolio/';

export default defineConfig({
  base,
  plugins: [
    {
      name: 'theme-background',
      transformIndexHtml: (html) => html.replaceAll('__THEME_BACKGROUND__', theme.colors.background),
    },
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
