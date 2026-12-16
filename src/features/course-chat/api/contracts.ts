import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const questionInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Escribe una pregunta de al menos 3 caracteres.')
    .max(2000, 'La pregunta no puede superar los 2000 caracteres.'),
  history: z
    .array(
      z.object({
        question: z.string().trim().min(3).max(2000),
        answer: z.string().trim().min(1).max(4000),
      }),
    )
    .max(6)
    .default([]),
});

const sourceSchema = z.object({
  chunkId: z.uuid(),
  documentId: z.uuid(),
  chunkIndex: z.number().int().nonnegative(),
  sectionTitle: z.string(),
  excerpt: z.string(),
  similarity: z.number(),
});

const common = {
  documentId: z.uuid(),
  answer: z.string().min(1),
};

export const questionResponseSchema = successSchema(
  z.discriminatedUnion('status', [
    z.object({
      ...common,
      status: z.literal('answered'),
      sources: z.array(sourceSchema),
    }),
    z.object({
      ...common,
      status: z.literal('insufficient_context'),
      sources: z.array(sourceSchema).length(0),
    }),
    z.object({
      ...common,
      status: z.literal('redirected'),
      sources: z.array(sourceSchema).length(0),
    }),
  ]),
);

export type CourseAnswer = z.infer<typeof questionResponseSchema>['data'];
