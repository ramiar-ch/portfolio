export const name = 'Ramiar Chowdhury';

// Menu order. Each slug maps to pages/<slug>.html.
// Optional head is extra HTML for the <head> of that page only.
export const menu = [
  {
    slug: 'about',
    label: 'About',
    head: `
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="static/attractor/attractor.css">
  <script type="module" src="static/attractor/figure.js"></script>`,
  },
  {
    slug: 'experience',
    label: 'Experience',
    head: `
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="static/attractor/attractor.css">
  <script type="module" src="static/orbit/figure.js"></script>`,
  },
  {
    slug: 'projects',
    label: 'Projects',
    head: `
  <link rel="icon" href="data:,">
  <script type="module" src="static/projects/covers.js"></script>`,
  },
  {
    slug: 'writing',
    label: 'Writing',
    head: `
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="static/rnn/rnn.css">
  <script type="module" src="static/rnn/figure.js"></script>`,
  },
  {
    slug: 'questions',
    label: 'Questions',
    head: `
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="static/attractor/attractor.css">
  <script type="module" src="static/neuron/figure.js"></script>`,
  },
  { slug: 'bookshelf', label: 'Bookshelf' },
  {
    slug: 'mathematics',
    label: 'Mathematics',
    head: `
  <link rel="stylesheet" href="static/fourier/fourier.css">
  <script type="module" src="static/fourier/figure.js"></script>`,
  },
  { slug: 'digital-minds', label: 'Digital Minds' },
  { slug: 'links', label: 'Links' },
];
