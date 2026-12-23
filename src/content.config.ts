import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { blogCategoryIds } from './data/blog';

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
      category: z.enum(blogCategoryIds),
      card: z.object({
        takeaway: z.string().min(1),
        cover: z.object({
          src: z.string().regex(/^\/(?!\/)/),
          alt: z.string().min(1),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          style: z.enum(['dark','diagram']).default('dark'),
        }),
      }),
      date: z.coerce.date(),
      tags: z.array(z.string().trim().min(1)).min(1).max(6),
      draft: z.boolean().default(false),
    }),
  }),
};
