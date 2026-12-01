import { z } from "zod";

const positiveInt = z.coerce.number().int().positive();
export const idParams = z.object({
  body: z.any().optional(),
  query: z.any().optional(),
  params: z.object({ id: positiveInt })
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(150),
    password: z.string().min(8).max(100)
  }),
  params: z.any().optional(),
  query: z.any().optional()
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1)
  }),
  params: z.any().optional(),
  query: z.any().optional()
});

export const movieSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().optional().nullable(),
    duration: z.number().int().positive(),
    ageRating: z.string().trim().min(1).max(10),
    posterUrl: z.string().url().optional().nullable()
  }),
  params: z.any().optional(),
  query: z.any().optional()
});

export const hallSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100),
    capacity: z.number().int().positive()
  }),
  params: z.any().optional(),
  query: z.any().optional()
});

export const sessionSchema = z.object({
  body: z.object({
    movieId: positiveInt,
    hallId: positiveInt,
    startsAt: z.string().datetime(),
    price: z.number().positive()
  }),
  params: z.any().optional(),
  query: z.any().optional()
});

export const bookingSchema = z.object({
  body: z.object({
    sessionId: positiveInt,
    row: positiveInt,
    seat: positiveInt
  }),
  params: z.any().optional(),
  query: z.any().optional()
});
