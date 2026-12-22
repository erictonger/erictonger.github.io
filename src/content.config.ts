import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  posts: defineCollection({
    loader: glob({
      pattern: '*/index.md', base: './src/content/posts',
      generateId: ({entry}) => entry.split('/')[0],
    }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      summary: z.string(),
      date: z.coerce.date(),
      tags: z.array(z.string()),
      draft: z.boolean().default(false),
    }),
  }),
};
