import type { Content } from '../src/content/schema';

export const animations = {
  travellingWave: {
    title: 'Travelling wave',
    description: 'A sine wave moves to the right. Each crest keeps the same height and distance from the next.',
  },
  lissajous: {
    title: 'Drifting Lissajous',
    description: 'Three horizontal swings meet two vertical ones. A shift in timing reshapes the loops.',
  },
  rose: {
    title: 'Sweeping rose',
    description: 'The petals of a polar rose split and merge as the frequency sweeps from one to seven and back.',
  },
  taylorSin: {
    title: 'Taylor series of sin x',
    description: 'Each new term in the Taylor polynomial follows the sine curve a little further from zero.',
  },
  fourierSquare: {
    title: 'Fourier square wave',
    description: 'Odd harmonics build a square wave. The overshoot at each jump never quite disappears.',
  },
  epicycles: {
    title: 'Fourier epicycles',
    description: 'A chain of rotating circles traces my initials. The Fourier coefficients set their size and timing.',
  },
  lorenz: {
    title: 'Lorenz attractor',
    description: 'One path winds between two lobes without repeating. Denser marks show where it lingers.',
  },
  galton: {
    title: 'Galton board',
    description: 'Each peg sends a ball left or right at random. Together, the balls build a bell-shaped histogram.',
  },
};

export const content: Content = {
  site: {
    title: 'Ramiar Chowdhury · ASCII maths portfolio',
    description:
      'Mathematical animations drawn in text characters, including Fourier epicycles, the Lorenz attractor and a Galton board.',
    image: 'og.png',
    imageAlt: 'The Lorenz attractor drawn in text characters on a cream background',
  },

  name: 'Ramiar Chowdhury',
  tagline: 'First-year Financial Mathematics and Statistics student at LSE',
  bio: [
    'I am a first-year student of Financial Mathematics and Statistics at the London School of Economics.',
    'I use text characters to animate mathematical ideas, from a travelling wave to a Galton board.',
  ],

  projects: [
    {
      title: 'Project One (placeholder)',
      summary: 'Placeholder summary. A real project will replace this entry.',
      tags: ['placeholder'],
      links: [{ label: 'Link (placeholder)', href: 'https://example.com/project-one' }],
      year: 2026,
    },
    {
      title: 'Project Two (placeholder)',
      summary: 'Placeholder summary. A real project will replace this entry.',
      tags: ['placeholder'],
      links: [{ label: 'Link (placeholder)', href: 'https://example.com/project-two' }],
      year: 2026,
    },
    {
      title: 'Project Three (placeholder)',
      summary: 'Placeholder summary. A real project will replace this entry.',
      tags: ['placeholder'],
      links: [{ label: 'Link (placeholder)', href: 'https://example.com/project-three' }],
      year: 2026,
    },
  ],

  experience: [
    {
      role: 'Role One (placeholder)',
      organisation: 'Organisation One (placeholder)',
      dates: '20XX – 20XX',
      summary: 'Placeholder summary. A real role will replace this entry.',
    },
    {
      role: 'Role Two (placeholder)',
      organisation: 'Organisation Two (placeholder)',
      dates: '20XX – 20XX',
      summary: 'Placeholder summary. A real role will replace this entry.',
    },
  ],

  contact: {
    email: 'placeholder@example.com',
    github: 'https://github.com/ramiar-ch',
    linkedin: 'https://www.linkedin.com/in/placeholder',
    cv: 'cv.pdf',
  },
};
