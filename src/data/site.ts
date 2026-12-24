import { parse } from 'yaml';
import { z } from 'astro/zod';
import content from './home.yaml?raw';

const text = z.string().trim().min(1);
const pair = z.tuple([text, text]);
const postSlug = text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const relatedPost = z.object({ label: text, post: postSlug });
const workHighlight = z.union([
  pair,
  z.tuple([text, text, relatedPost]),
]);
export const navigationTargets = {
  work: '/#work',
  projects: '/#projects',
  blog: '/posts/',
  certifications: '/#certifications',
  awards: '/#awards',
} as const;
const experience = z.object({
  description: text,
  projects: z.array(z.object({
    id: text, title: text, period: text, role: text.optional(), summary: text,
    stack: z.array(text).optional(), indexLabel: text.optional(), highlights: z.array(pair).min(1),
    relatedPost: relatedPost.optional(),
  })),
});

export const site = z.object({
  name: text, role: text, title: text, description: text,
  navigation: z.array(z.object({id: z.enum(['work', 'projects', 'blog', 'certifications', 'awards']), label: text, title: text})),
  hero: z.object({
    greeting: text, headline: text, tagline: text, intro: text,
    tags: z.array(text).default([]), primary: text, secondary: text,
    photo: z.object({
      alt: text,
    }),
  }),
  featuredPosts: z.array(postSlug).min(1),
  work: z.array(z.object({
    company: text, logo: z.enum(['bytedance']).optional(), role: text, focus: text, period: text, highlights: z.array(workHighlight).min(1),
  })).min(1),
  about: z.object({ paragraphs: z.array(text), skills: z.array(pair) }),
  certifications: z.array(z.tuple([text, text, text])),
  awards: z.array(z.object({
    title: text,
    image: z.enum(['spot-bonus']).optional(),
    entries: z.array(z.object({period: text, category: text, detail: text})).min(1),
  })).default([]),
  contact: z.object({message: text, links: z.array(pair)}),
  experience,
}).parse(parse(content));
