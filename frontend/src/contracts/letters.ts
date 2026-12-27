import { z } from 'zod';

export const LETTER_CATEGORY_SLUGS = [
  'for-the-tired',
  'for-the-lonely',
  'for-the-dreamers',
  'for-the-overthinkers',
  'for-the-strong-ones',
  'new-beginnings',
  'christmas-greetings',
  'love-and-appreciation',
] as const;

export type LetterCategorySlug = (typeof LETTER_CATEGORY_SLUGS)[number];

export const LETTER_FSM_STATES = [
  'IDLE',
  'SELECTED',
  'OPENING',
  'REVEALING',
  'READING',
  'ACTIONS',
  'CLOSING',
] as const;

export type LetterMachineState = (typeof LETTER_FSM_STATES)[number];

export const LetterCategorySchema = z.object({
  slug: z.enum(LETTER_CATEGORY_SLUGS),
  name: z.string().min(1),
  description: z.string(),
  published_count: z.number().int().nonnegative(),
});

export type LetterCategory = z.infer<typeof LetterCategorySchema>;

export const PublishedLetterSchema = z.object({
  public_id: z.string().min(10),
  category: z.object({
    slug: z.enum(LETTER_CATEGORY_SLUGS),
    name: z.string().min(1),
  }),
  title: z.string().min(1),
  body: z.string().min(1),
  attribution: z.string().nullable(),
  tags: z.array(z.string()),
  published_at: z.string(),
});

export type PublishedLetter = z.infer<typeof PublishedLetterSchema>;

export const SubmitLetterResultSchema = z.object({
  public_id: z.string().min(10),
  status: z.string(),
  letter: PublishedLetterSchema.nullable(),
  message: z.string(),
});

export type SubmitLetterResult = z.infer<typeof SubmitLetterResultSchema>;
