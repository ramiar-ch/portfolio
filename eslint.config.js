import js from '@eslint/js';

const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

export default [
  { ignores: ['dist/', 'mockups/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    files: ['static/**/*.js', 'e2e/**/*.js'],
    languageOptions: {
      globals: readonly([
        'window', 'document', 'location', 'console', 'URLSearchParams', 'ResizeObserver',
        'IntersectionObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLCanvasElement', 'fetch', 'createImageBitmap',
      ]),
    },
  },
  {
    files: ['*.mjs'],
    languageOptions: { globals: readonly(['process', 'console', 'URL']) },
  },
];
