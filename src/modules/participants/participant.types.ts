import type { ObjectId } from "mongodb";

export interface ParticipantDocument {
  _id?: ObjectId;
  eventId: ObjectId;
  eventTitle: string;
  eventType: string;
  eventImageUrl: string;
  eventLocation: string;
  eventDate: Date;
  userId: string;
  userName: string;
  userEmail: string;
  joinedAt: Date;
}
