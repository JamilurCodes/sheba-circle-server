import { z } from "zod";
import { EVENT_TYPES } from "./event.types.js";

const futureEventDate = z.coerce.date().refine(
  (date) => date.getTime() > Date.now(),
  "Event date must be in the future.",
);

const eventFields = {
  title: z.string().trim().min(5, "Title must contain at least 5 characters.").max(120),
  description: z.string().trim().min(20, "Description must contain at least 20 characters.").max(3000),
  eventType: z.enum(EVENT_TYPES),
  imageUrl: z
    .string()
    .trim()
    .url("Please provide a valid image URL.")
    .refine((value) => value.startsWith("https://") || value.startsWith("http://"), "Image URL must use HTTP or HTTPS."),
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
  eventType: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.enum(EVENT_TYPES).optional()),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventListQuery = z.infer<typeof eventListQuerySchema>;
