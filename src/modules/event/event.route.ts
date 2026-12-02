import { Router } from "express";
import { auth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as eventController from "./event.controller";
import { createEventSchema, idParamSchema, listQuerySchema, updateEventSchema } from "./event.validation";

const router = Router();

router.post("/", auth("organizer"), validate(createEventSchema), eventController.createEvent);
router.get("/", validate(listQuerySchema, "query"), eventController.getAllEvents);
router.get("/:id", validate(idParamSchema, "params"), eventController.getEventById);
// Existence (404) is checked before ownership/role (403), so there is no role
// guard here; the service enforces "organizer who owns the event".
router.patch(
  "/:id",
  auth(),
  validate(idParamSchema, "params"),
  validate(updateEventSchema),
  eventController.updateEvent,
);
router.delete("/:id", auth(), validate(idParamSchema, "params"), eventController.deleteEvent);

export const eventRoutes = router;
