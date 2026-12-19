import type { ObjectId } from "mongodb";

export const EVENT_TYPES = [
  "Cleanup",
  "Plantation",
  "Donation",
  "Clothes Distribution",
  "Food Distribution",
  "Awareness",
  "Other",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface EventDocument {
  _id?: ObjectId;
  title: string;
  description: string;
  eventType: EventType;
  imageUrl: string;
  location: string;
  eventDate: Date;
  createdById: string;
  createdByEmail: string;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}
