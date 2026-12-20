import { MongoServerError, ObjectId } from "mongodb";
import { getDatabase, withTransaction } from "../../config/database.js";
import { ApiError } from "../../middleware/errorHandler.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { EventDocument } from "../events/event.types.js";
import type { ParticipantDocument } from "./participant.types.js";

function participantsCollection() {
  return getDatabase().collection<ParticipantDocument>("eventParticipants");
}

function eventsCollection() {
  return getDatabase().collection<EventDocument>("events");
}

function parseEventId(id: string): ObjectId {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, "Invalid event ID.");
  return new ObjectId(id);
}

export async function joinEvent(eventId: string, user: AuthenticatedUser): Promise<ParticipantDocument> {
  const objectId = parseEventId(eventId);

  try {
    return await withTransaction(async (session) => {
      const events = eventsCollection();
      const event = await events.findOne({ _id: objectId }, { session });

      if (!event) throw new ApiError(404, "Event not found.");
      if (event.eventDate.getTime() <= Date.now()) {
        throw new ApiError(409, "You cannot join an event that has already started or passed.");
      }

      // Writing to the event serializes this join with concurrent event updates and deletion.
      const lock = await events.updateOne(
        { _id: objectId },
        { $set: { updatedAt: new Date() } },
        { session },
      );
      if (lock.matchedCount === 0) throw new ApiError(404, "Event not found.");

      const participation: ParticipantDocument = {
        eventId: objectId,
        eventTitle: event.title,
        eventType: event.eventType,
        eventImageUrl: event.imageUrl,
        eventLocation: event.location,
        eventDate: event.eventDate,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        joinedAt: new Date(),
      };

      const result = await participantsCollection().insertOne(participation, { session });
      return { ...participation, _id: result.insertedId };
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError(409, "You have already joined this event.");
    }
    throw error;
  }
}

export async function getEventsJoinedBy(userId: string): Promise<ParticipantDocument[]> {
  return participantsCollection()
    .find({ userId })
    .sort({ eventDate: 1, joinedAt: -1 })
    .toArray();
}
