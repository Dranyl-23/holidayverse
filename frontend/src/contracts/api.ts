import { z } from 'zod';

export const PaginationMetaSchema = z.object({
  current_page: z.number().int().positive(),
  per_page: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  last_page: z.number().int().positive(),
});

export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export const ApiErrorBodySchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.string(), z.array(z.string())).optional(),
});

export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

export const ApiMetaSchema = z
  .object({
    timestamp_utc: z.string().min(1),
    pagination: PaginationMetaSchema.optional(),
    selection_note: z.string().optional(),
    fallback: z.string().optional(),
  })
  .passthrough();

export type ApiMeta = z.infer<typeof ApiMetaSchema>;

export function createApiEnvelopeSchema<TData>(dataSchema: z.ZodType<TData>) {
  return z.object({
    data: dataSchema,
    meta: ApiMetaSchema.optional(),
    error: ApiErrorBodySchema.optional(),
  });
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: ApiMeta;
  error?: ApiErrorBody;
}
