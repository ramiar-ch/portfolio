import { describe, expect, it } from 'vitest';
import { content } from '../content/content';
import { validateContent } from '../src/content/schema';

describe('content.ts', () => {
  it('passes its schema', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('has the draft bio, ASCII Grapher as the first project and the contact links', () => {
    expect(content.name).toBe('Ramiar Chowdhury');
    expect(content.bio.length).toBeGreaterThanOrEqual(2);
    expect(content.bio.length).toBeLessThanOrEqual(3);
    expect(content.projects[0]).toMatchObject({
      id: 'ascii-grapher',
      title: 'ASCII Grapher',
      repoUrl: 'https://github.com/ramiar-ch/ascii-grapher',
      liveUrl: 'https://ramiar-ch.github.io/ascii-grapher/',
      demo: {
        type: 'iframe',
        src: 'https://ramiar-ch.github.io/ascii-grapher/?embed=1',
        previewAscii: expect.stringMatching(/^[\x20-\x7e]+\n[\x20-\x7e\n]+$/),
      },
    });
    const ids = content.projects.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).not.toMatch(/\s/);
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
    const first = content.projects[0]!;
    broken.projects = [
      first,
      { ...first, description: 'One. Two! Three?', repoUrl: 'not a URL' },
      { ...first, tags: 'maths', demo: { type: 'video', src: 'javascript:alert(1)', previewAscii: '' } },
    ];
    (broken.experience as Record<string, unknown>[])[0]!.dates = 7;
    expect(validateContent(broken)).toEqual([
      'projects[1].description must be at most two sentences',
      'projects[1].repoUrl must be an HTTP or HTTPS URL',
      'projects[2].tags must be a list',
      'projects[2].demo.type must be iframe',
      'projects[2].demo.src must be an HTTP or HTTPS URL',
      'projects[2].demo.previewAscii must be a non-empty string',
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
