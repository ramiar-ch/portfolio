import type { Content } from '../src/content/schema';

export const content: Content = {
  site: {
    title: 'Ramiar Chowdhury · ASCII maths portfolio',
    description:
      'Mathematical animations drawn in text characters: a grapher for your own equations, Fourier epicycles, the Lorenz attractor and a Galton board.',
    image: 'og.png',
    imageAlt: 'The Lorenz attractor drawn in text characters on a cream background',
  },

  name: 'Ramiar Chowdhury',
  tagline: 'First-year Financial Mathematics and Statistics student at LSE',
  bio: [
    'I am a first-year student of Financial Mathematics and Statistics at the London School of Economics.',
    'This site is a collection of mathematical animations drawn entirely in text characters, with a grapher that plots whatever equation you type into it.',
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
