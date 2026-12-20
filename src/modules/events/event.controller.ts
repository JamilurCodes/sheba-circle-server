import type { RequestHandler } from "express";
import { ApiError } from "../../middleware/errorHandler.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type {
  CreateEventInput,
  EventListQuery,
  UpdateEventInput,
} from "./event.validation.js";
import {
  createEvent,
  deleteEvent,
  getEventDetails,
  getEventsCreatedBy,
  getUpcomingEvents,
  updateEvent,
} from "./event.service.js";

function currentUser(user: AuthenticatedUser | undefined): AuthenticatedUser {
  if (!user) throw new ApiError(401, "Authentication required.");
  return user;
}

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function positiveInteger(value: unknown, fallback: number, maximum: number): number {
  if (typeof value !== "string") return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
}

// Home page: exactly the six nearest upcoming events (or fewer when fewer exist).
export const getFeaturedUpcomingEvents: RequestHandler = async (req, res) => {
  const result = await getUpcomingEvents({
    page: 1,
    limit: positiveInteger(req.query.limit, 6, 6),
  });
  res.status(200).json({ success: true, data: result.data });
};

// Upcoming Events page: all future events, with optional search/type filters and pagination.
export const getAllUpcomingEvents: RequestHandler = async (req, res) => {
  const { eventType } = res.locals.validatedQuery as EventListQuery;
  const result = await getUpcomingEvents({
    page: positiveInteger(req.query.page, 1, 1_000_000),
    limit: positiveInteger(req.query.limit, 12, 50),
    search: queryString(req.query.search),
    eventType,
  });
  res.status(200).json({ success: true, ...result });
};

export const getSingleEvent: RequestHandler = async (req, res) => {
  // The route is public; when a valid Bearer token is sent, isJoined reflects the caller.
  const event = await getEventDetails(String(req.params.id), req.authUser?.id);
  res.status(200).json({ success: true, data: event });
};

export const createNewEvent: RequestHandler = async (req, res) => {
  const event = await createEvent(req.body as CreateEventInput, currentUser(req.authUser));
  res.status(201).json({ success: true, message: "Event created successfully.", data: event });
};

export const getMyEvents: RequestHandler = async (req, res) => {
  const events = await getEventsCreatedBy(currentUser(req.authUser).id);
  res.status(200).json({ success: true, data: events });
};

export const updateMyEvent: RequestHandler = async (req, res) => {
  const event = await updateEvent(
    String(req.params.id),
    req.body as UpdateEventInput,
    currentUser(req.authUser),
  );
  res.status(200).json({ success: true, message: "Event updated successfully.", data: event });
};

export const deleteMyEvent: RequestHandler = async (req, res) => {
  await deleteEvent(String(req.params.id), currentUser(req.authUser));
  res.status(200).json({ success: true, message: "Event deleted successfully." });
};
