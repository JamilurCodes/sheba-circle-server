import { ObjectId, type Filter } from "mongodb";
import { getDatabase, withTransaction } from "../../config/database.js";
import { ApiError } from "../../middleware/errorHandler.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { ParticipantDocument } from "../participants/participant.types.js";
import type { EventDocument } from "./event.types.js";
import type { CreateEventInput, UpdateEventInput } from "./event.validation.js";

function eventsCollection() {
  return getDatabase().collection<EventDocument>("events");
}

function parseEventId(id: string): ObjectId {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new ApiError(400, "Invalid event ID.");
  }
  return new ObjectId(id);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface UpcomingEventsOptions {
  page: number;
  limit: number;
  search?: string;
  eventType?: string;
}

export interface EventDetails extends EventDocument {
  participantCount: number;
  isJoined: boolean;
}

function participantsCollection() {
  return getDatabase().collection<ParticipantDocument>("eventParticipants");
}

type ParticipantSnapshotUpdate = Partial<
  Pick<
    ParticipantDocument,
    "eventTitle" | "eventType" | "eventImageUrl" | "eventLocation" | "eventDate"
  >
>;

function participantSnapshotUpdates(input: UpdateEventInput): ParticipantSnapshotUpdate {
  const updates: ParticipantSnapshotUpdate = {};

  if (input.title !== undefined) updates.eventTitle = input.title;
  if (input.eventType !== undefined) updates.eventType = input.eventType;
  if (input.imageUrl !== undefined) updates.eventImageUrl = input.imageUrl;
  if (input.location !== undefined) updates.eventLocation = input.location;
  if (input.eventDate !== undefined) updates.eventDate = input.eventDate;

  return updates;
}

export async function createEvent(
  input: CreateEventInput,
  user: AuthenticatedUser,
): Promise<EventDocument> {
  const now = new Date();
  const event: EventDocument = {
    ...input,
    createdById: user.id,
    createdByEmail: user.email,
    createdByName: user.name,
    createdAt: now,
    updatedAt: now,
  };

  const result = await eventsCollection().insertOne(event);
  return { ...event, _id: result.insertedId };
}

export async function getUpcomingEvents(options: UpcomingEventsOptions) {
  const filter: Filter<EventDocument> = {
    eventDate: { $gt: new Date() },
  };

  if (options.eventType) filter.eventType = options.eventType as EventDocument["eventType"];

  if (options.search) {
    const searchRegex = new RegExp(escapeRegex(options.search), "i");
    filter.$or = [
      { title: searchRegex },
      { description: searchRegex },
      { location: searchRegex },
    ];
  }

  const skip = (options.page - 1) * options.limit;
  const [data, total] = await Promise.all([
    eventsCollection().find(filter).sort({ eventDate: 1 }).skip(skip).limit(options.limit).toArray(),
    eventsCollection().countDocuments(filter),
  ]);

  return {
    data,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit),
    },
  };
}

export async function getEventById(id: string): Promise<EventDocument> {
  const event = await eventsCollection().findOne({ _id: parseEventId(id) });
  if (!event) throw new ApiError(404, "Event not found.");
  return event;
}

// Public event details, enriched with participant count and the caller's join state.
export async function getEventDetails(id: string, userId?: string): Promise<EventDetails> {
  const event = await getEventById(id);
  const participants = participantsCollection();

  const [participantCount, participation] = await Promise.all([
    participants.countDocuments({ eventId: event._id }),
    userId
      ? participants.findOne({ eventId: event._id, userId }, { projection: { _id: 1 } })
      : Promise.resolve(null),
  ]);

  return {
    ...event,
    participantCount,
    isJoined: Boolean(participation),
  };
}

export async function getEventsCreatedBy(userId: string): Promise<EventDocument[]> {
  return eventsCollection()
    .find({ createdById: userId })
    .sort({ eventDate: 1, createdAt: -1 })
    .toArray();
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
  user: AuthenticatedUser,
): Promise<EventDocument> {
  const objectId = parseEventId(id);
  const snapshotUpdates = participantSnapshotUpdates(input);

  return withTransaction(async (session) => {
    const collection = eventsCollection();
    const existing = await collection.findOne({ _id: objectId }, { session });

    if (!existing) throw new ApiError(404, "Event not found.");
    if (existing.createdById !== user.id) {
      throw new ApiError(403, "You can only update events that you created.");
    }

    const result = await collection.updateOne(
      { _id: objectId, createdById: user.id },
      { $set: { ...input, updatedAt: new Date() } },
      { session },
    );

    if (result.matchedCount === 0) throw new ApiError(404, "Event no longer exists.");

    if (Object.keys(snapshotUpdates).length > 0) {
      await participantsCollection().updateMany(
        { eventId: objectId },
        { $set: snapshotUpdates },
        { session },
      );
    }

    const updatedEvent = await collection.findOne({ _id: objectId }, { session });
    if (!updatedEvent) throw new ApiError(404, "Event no longer exists.");
    return updatedEvent;
  });
}

export async function deleteEvent(id: string, user: AuthenticatedUser): Promise<void> {
  const objectId = parseEventId(id);

  await withTransaction(async (session) => {
    const collection = eventsCollection();
    const existing = await collection.findOne({ _id: objectId }, { session });

    if (!existing) throw new ApiError(404, "Event not found.");
    if (existing.createdById !== user.id) {
      throw new ApiError(403, "You can only delete events that you created.");
    }

    const result = await collection.deleteOne(
      { _id: objectId, createdById: user.id },
      { session },
    );
    if (result.deletedCount === 0) throw new ApiError(404, "Event no longer exists.");

    await participantsCollection().deleteMany({ eventId: objectId }, { session });
  });
}
