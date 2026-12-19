import { Router } from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { getMyJoinedEvents, joinAnEvent } from "./participant.controller.js";

const router = Router();

router.post("/events/:eventId/join", verifyToken, joinAnEvent);
router.get("/me/joined-events", verifyToken, getMyJoinedEvents);

export default router;
