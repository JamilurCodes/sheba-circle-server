import { z } from "zod";
import { EVENT_TYPES } from "./event.types.js";

const MAX_EVENT_PAGE = 1_000_000;
const MAX_EVENT_LIMIT = 50;
const MAX_EVENT_SEARCH_LENGTH = 100;

const futureEventDate = z.coerce.date().refine(
  (date) => date.getTime() > Date.now(),
  "Event date must be in the future.",
);

function positiveIntegerQuery(defaultValue: number, maximum: number) {
  return z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      if (!/^\d+$/.test(trimmed)) return Number.NaN;
      return Number(trimmed);
    },
    z
      .number()
      .int()
      .min(1)
      .max(Number.MAX_SAFE_INTEGER)
      .transform((value) => Math.min(value, maximum))
      .default(defaultValue),
  );
}

function trimmedOptionalQueryString(maximumLength: number) {
  return z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      const trimmed = value.trim();
      return trimmed || undefined;
    },
    z
      .string()
      .max(maximumLength, `Search must be at most ${maximumLength} characters.`)
      .optional(),
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const eventFields = {
  title: z.string().trim().min(5, "Title must contain at least 5 characters.").max(120),
  description: z.string().trim().min(20, "Description must contain at least 20 characters.").max(3000),
  eventType: z.enum(EVENT_TYPES),
  imageUrl: z
    .string()
    .trim()
    .url("Please provide a valid image URL.")
    .refine(isHttpUrl, "Image URL must use HTTP or HTTPS."),
  location: z.string().trim().min(3).max(180),
  eventDate: futureEventDate,
};

export const createEventSchema = z.object(eventFields).strict();

export const updateEventSchema = z
  .object(eventFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "Provide at least one field to update.");

export const eventListQuerySchema = z.object({
  page: positiveIntegerQuery(1, MAX_EVENT_PAGE),
  limit: positiveIntegerQuery(12, MAX_EVENT_LIMIT),
  eventType: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.enum(EVENT_TYPES).optional()),
  search: trimmedOptionalQueryString(MAX_EVENT_SEARCH_LENGTH),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventListQuery = z.infer<typeof eventListQuerySchema>;
