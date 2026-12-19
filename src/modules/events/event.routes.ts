import { Router } from "express";
import { optionalVerifyToken, verifyToken } from "../../middleware/verifyToken.js";
import { validateBody } from "../../middleware/validateRequest.js";
import {
  createNewEvent,
  deleteMyEvent,
  getAllUpcomingEvents,
  getFeaturedUpcomingEvents,
  getMyEvents,
  getSingleEvent,
  updateMyEvent,
} from "./event.controller.js";
import { createEventSchema, updateEventSchema } from "./event.validation.js";

const router = Router();

// Public routes
router.get("/events/upcoming", getFeaturedUpcomingEvents);
router.get("/events", getAllUpcomingEvents);
router.get("/events/:id", optionalVerifyToken, getSingleEvent);

// Private routes
router.get("/me/events", verifyToken, getMyEvents);
router.post("/events", verifyToken, validateBody(createEventSchema), createNewEvent);
router.patch("/events/:id", verifyToken, validateBody(updateEventSchema), updateMyEvent);
router.delete("/events/:id", verifyToken, deleteMyEvent);

export default router;
