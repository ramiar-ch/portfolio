import type { Content } from '../src/content/schema';
import { projects } from './projects.ts';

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

  projects,

  experience: [
    {
      role: 'Technology Subcommittee Member',
      organisation: 'LSESU Programming Society',
      dates: 'Oct 2026 – present',
      summary:
        'I write weekly blog posts on technology and competitive programming for an audience of over 2,000 followers, and run biweekly competitive programming workshops for groups of 20 or more students.',
    },
    {
      role: 'Sponsorship Subcommittee Member',
      organisation: 'LSESU FinTech Society',
      dates: 'Oct 2026 – present',
      summary:
        'In a team of four, I secured sponsorship from more than 15 firms across financial services and technology, and built an outreach tracker that raised the response rate from 9% to 15%.',
    },
    {
      role: 'Open House Insight Event',
      organisation: 'Wells Fargo',
      dates: 'Oct 2026',
      summary:
        'I learned about corporate and investment banking and analysed a hypothetical acquisition of Warner Bros. by Netflix, weighing regulatory scrutiny and proposing remedies such as divestitures.',
    },
    {
      role: 'Pre-University Summer Academy',
      organisation: 'Morgan Stanley',
      dates: 'Jul 2026 – Aug 2026',
      summary:
        'I made mock asset allocations and portfolio adjustments with real-world data in an AmplifyME trading simulation, and took part in lectures on monetary dynamics.',
    },
    {
      role: 'Mathematics Tutor',
      organisation: 'Private',
      dates: 'Jun 2025 – present',
      summary:
        'I have tutored for more than 400 hours for A-level, GCSE and grammar school admissions with a 95% success rate, designing lesson plans for each student, including students with SEN.',
    },
    {
      role: 'Technology Summer Internship (Pre-University)',
      organisation: 'J.P. Morgan Chase',
      dates: 'Aug 2024',
      summary:
        'I pitched blockchain-based smart contracts for commercial and industrial loans to 50 interns and J.P. Morgan technologists, and led research for a team of four on how Agile development speeds up delivery.',
    },
  ],

  contact: {
    email: 'r.f.chowdhury@lse.ac.uk',
    github: 'https://github.com/ramiar-ch',
    linkedin: 'https://www.linkedin.com/in/ramiar-chowdhury/',
  },
};
