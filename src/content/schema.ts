export interface Link {
  label: string;
  href: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  repoUrl: string;
  liveUrl: string;
  demo?: {
    type: 'iframe';
    src: string;
    previewAscii: string;
  };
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

export function isWebUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

const webUrl: Check = (value, path, problems) => {
  if (!isWebUrl(value)) problems.push(`${path} must be an HTTP or HTTPS URL`);
};

const description: Check = (value, path, problems) => {
  text(value, path, problems);
  if (typeof value === 'string' && value.trim().split(/(?<=[.!?])\s+/).length > 2) {
    problems.push(`${path} must be at most two sentences`);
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

const demo = record({
  type: (value, path, problems) => {
    if (value !== 'iframe') problems.push(`${path} must be iframe`);
  },
  src: webUrl,
  previewAscii: text,
});

const project = record({
  id: text,
  title: text,
  description,
  tags: list(text),
  repoUrl: webUrl,
  liveUrl: webUrl,
  demo: (value, path, problems) => {
    if (value !== undefined) demo(value, path, problems);
  },
});

const schema = record({
  site: record({ title: text, description: text, image: text, imageAlt: text }),
  name: text,
  tagline: text,
  bio: list(text, 1),
  projects: list(project),
  experience: list(record({ role: text, organisation: text, dates: text, summary: text })),
  contact: record({ email: text, github: text, linkedin: text, cv: text }),
});

export function validateContent(value: unknown): string[] {
  const problems: string[] = [];
  schema(value, '', problems);
  return problems;
}
