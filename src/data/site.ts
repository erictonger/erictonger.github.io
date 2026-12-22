import { parse } from 'yaml';
import { z } from 'astro/zod';
import content from './home.yaml?raw';

const text = z.string().trim().min(1);
const percent = z.number().min(0).max(100);
const pair = z.tuple([text, text]);
const experience = z.object({
  heading: text, description: text,
  projects: z.array(z.object({
    id: text, title: text, period: text, role: text.optional(), summary: text,
    stack: z.array(text).optional(), highlights: z.array(pair).min(1),
  })),
});

export const site = z.object({
  name: text, role: text, title: text, description: text,
  navigation: z.array(z.object({id: text, label: text, title: text})),
  hero: z.object({
    greeting: text, headline: text, tagline: text, intro: text,
    tags: z.array(text).min(1), primary: text, secondary: text,
    photo: z.object({
      alt: text, desktopY: percent, mobileY: percent,
    }),
  }),
  projects: z.array(z.object({
    post: text, category: text, outcome: text, cover: text, alt: text,
  })).min(1).max(6),
  work: z.array(z.object({
    company: text, role: text, focus: text, period: text, highlights: z.array(pair).min(1),
  })).min(1),
  about: z.object({ paragraphs: z.array(text), skills: z.array(pair) }),
  certifications: z.array(z.tuple([text, text, text])),
  contact: z.object({message: text, links: z.array(pair)}),
  languages: z.object({zh: experience, en: experience}),
}).parse(parse(content));
