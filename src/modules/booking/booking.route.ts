import { Router } from "express";
import { auth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as bookingController from "./booking.controller";
import { bookingIdSchema, createBookingSchema } from "./booking.validation";

const router = Router();

router.post("/", auth(), validate(createBookingSchema), bookingController.bookTickets);
router.get("/", auth(), bookingController.getUserBookings);
router.patch("/:id/cancel", auth(), validate(bookingIdSchema, "params"), bookingController.cancelBooking);

export const bookingRoutes = router;
