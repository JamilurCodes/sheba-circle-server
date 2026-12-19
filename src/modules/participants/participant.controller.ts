import type { RequestHandler } from "express";
import { ApiError } from "../../middleware/errorHandler.js";
import { getEventsJoinedBy, joinEvent } from "./participant.service.js";

export const joinAnEvent: RequestHandler = async (req, res) => {
  if (!req.authUser) throw new ApiError(401, "Authentication required.");
  const participation = await joinEvent(String(req.params.eventId), req.authUser);
  res.status(201).json({
    success: true,
    message: "You joined the event successfully.",
    data: participation,
  });
};

export const getMyJoinedEvents: RequestHandler = async (req, res) => {
  if (!req.authUser) throw new ApiError(401, "Authentication required.");
  const participations = await getEventsJoinedBy(req.authUser.id);
  res.status(200).json({ success: true, data: participations });
};
