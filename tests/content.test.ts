import { describe, expect, it } from 'vitest';
import { content } from '../content/content';
import { validateContent } from '../src/content/schema';

describe('content.ts', () => {
  it('passes its schema', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('has the draft bio, three placeholder projects and the contact links', () => {
    expect(content.name).toBe('Ramiar Chowdhury');
    expect(content.bio.length).toBeGreaterThanOrEqual(2);
    expect(content.bio.length).toBeLessThanOrEqual(3);
    expect(content.projects).toHaveLength(3);
    for (const project of content.projects) expect(project.title).toMatch(/placeholder/i);
    expect(content.experience.length).toBeGreaterThan(0);
    for (const entry of content.experience) expect(entry.role).toMatch(/placeholder/i);
    expect(content.contact.github).toBe('https://github.com/ramiar-ch');
    expect(content.contact.email).toMatch(/placeholder/i);
    expect(content.contact.linkedin).toMatch(/placeholder/i);
    expect(content.contact.cv).toBe('cv.pdf');
  });
});

describe('validateContent', () => {
  const copy = (): Record<string, unknown> => JSON.parse(JSON.stringify(content)) as Record<string, unknown>;

  it('reports a missing or empty field with its path', () => {
    const missing = copy();
    delete missing.tagline;
    expect(validateContent(missing)).toEqual(['tagline must be a non-empty string']);
    expect(validateContent({ ...copy(), name: '  ' })).toEqual(['name must be a non-empty string']);
  });

  it('reports problems inside lists by index', () => {
    const broken = copy();
    (broken.projects as Record<string, unknown>[])[1]!.year = '2026';
    (broken.projects as Record<string, unknown>[])[2]!.tags = 'maths';
    (broken.experience as Record<string, unknown>[])[0]!.dates = 7;
    expect(validateContent(broken)).toEqual([
      'projects[1].year must be a four-digit year',
      'projects[2].tags must be a list',
      'experience[0].dates must be a non-empty string',
    ]);
  });

  it('reports unknown fields, an empty bio and values of the wrong shape', () => {
    expect(validateContent({ ...copy(), blog: [] })).toEqual(['blog is not a known field']);
    expect(validateContent({ ...copy(), bio: [] })).toEqual(['bio must have at least 1 entry']);
    expect(validateContent({ ...copy(), contact: 'me' })).toEqual(['contact must be an object']);
    expect(validateContent(null)).toEqual([' must be an object']);
  });
});
