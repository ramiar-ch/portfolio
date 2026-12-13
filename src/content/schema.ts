export interface Link {
  label: string;
  href: string;
}

export interface Project {
  title: string;
  summary: string;
  tags: string[];
  links: Link[];
  year: number;
}

export interface Experience {
  role: string;
  organisation: string;
  dates: string;
  summary: string;
}

export interface Contact {
  email: string;
  github: string;
  linkedin: string;
  cv: string;
}

export interface Site {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export interface Content {
  site: Site;
  name: string;
  tagline: string;
  bio: string[];
  projects: Project[];
  experience: Experience[];
  contact: Contact;
}

type Check = (value: unknown, path: string, problems: string[]) => void;

const text: Check = (value, path, problems) => {
  if (typeof value !== 'string' || value.trim() === '') problems.push(`${path} must be a non-empty string`);
};

const year: Check = (value, path, problems) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1900 || value > 2200) {
    problems.push(`${path} must be a four-digit year`);
  }
};

function list(item: Check, min = 0): Check {
  return (value, path, problems) => {
    if (!Array.isArray(value)) {
      problems.push(`${path} must be a list`);
      return;
    }
    if (value.length < min) problems.push(`${path} must have at least ${min} ${min === 1 ? 'entry' : 'entries'}`);
    value.forEach((entry, index) => item(entry, `${path}[${index}]`, problems));
  };
}

function record(fields: Record<string, Check>): Check {
  return (value, path, problems) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      problems.push(`${path} must be an object`);
      return;
    }
    const entries = value as Record<string, unknown>;
    for (const [key, check] of Object.entries(fields)) check(entries[key], path ? `${path}.${key}` : key, problems);
    for (const key of Object.keys(entries)) {
      if (!(key in fields)) problems.push(`${path ? `${path}.${key}` : key} is not a known field`);
    }
  };
}

const link = record({ label: text, href: text });

const schema = record({
  site: record({ title: text, description: text, image: text, imageAlt: text }),
  name: text,
  tagline: text,
  bio: list(text, 1),
  projects: list(record({ title: text, summary: text, tags: list(text), links: list(link), year })),
  experience: list(record({ role: text, organisation: text, dates: text, summary: text })),
  contact: record({ email: text, github: text, linkedin: text, cv: text }),
});

export function validateContent(value: unknown): string[] {
  const problems: string[] = [];
  schema(value, '', problems);
  return problems;
}
