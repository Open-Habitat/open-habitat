import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import { i18nLoader } from '@astrojs/starlight/loaders';
import { docsCollectionLoader } from '../docs.mjs';

// Root-relative files under public/, never a remote URL, query or fragment.
const publicFile = (extension: RegExp) => z.string()
  .regex(/^\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/)
  .regex(extension);

export const collections = {
  blog: defineCollection({
    loader: glob({ base: './src/content/blog', pattern: '*.md' }),
    schema: z.object({
      title: z.string().trim().min(1),
      description: z.string().trim().min(1),
      // Markdown's YAML parser can supply a Date for an unquoted day.
      date: z.union([z.date(), z.iso.date().transform((date) => new Date(date))])
        .refine((date) => +date % 86_400_000 === 0, 'Use a calendar date (YYYY-MM-DD)'),
      author: z.string().trim().min(1).default('Jari Mustonen'),
      draft: z.boolean(),
      // What a shared link shows when the post has no demo: a reviewed image in public/.
      share: z.object({
        image: publicFile(/\.(png|jpe?g|webp)$/),
        alt: z.string().trim().min(1),
      }).optional(),
      // A post without a demo is text and figures only.
      video: z.object({
        live: publicFile(/\.html$/),
        poster: publicFile(/\.(webp|avif|png|jpe?g)$/),
        posterDark: publicFile(/\.(webp|avif|png|jpe?g)$/),
        alt: z.string().trim().min(1),
        length: z.number().positive(),
        // top: the post opens with the demo; end: the text sets it up and the demo follows.
        placement: z.enum(['top', 'end']).default('top'),
        chapters: z.array(z.object({
          label: z.string().trim().min(1),
          start: z.number().nonnegative(),
        })).min(2).optional(),
      }).refine(({ length, chapters }) => !chapters || chapters.every(({ start }, i) =>
        start < length && (i === 0 ? start === 0 : start > chapters[i - 1].start)), {
        path: ['chapters'], message: 'Chapters must start at zero and increase to less than the video length',
      }).optional(),
    }),
  }),
  docs: defineCollection({ loader: docsCollectionLoader(), schema: docsSchema() }),
  // The theme menu names the brand's themes, Day and Night.
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
