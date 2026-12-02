import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import * as bookingService from "./booking.service";

export const bookTickets = async (req: Request, res: Response) => {
  const { event_id, tickets_booked } = req.body;
  const booking = await bookingService.bookTickets(req.user!.id, event_id, tickets_booked);
  sendResponse(res, 201, "Tickets booked successfully", booking);
};

export const getUserBookings = async (req: Request, res: Response) => {
  const bookings = await bookingService.getUserBookings(req.user!.id);
  sendResponse(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking = async (req: Request, res: Response) => {
  const booking = await bookingService.cancelBooking(req.user!.id, Number(req.params.id));
  sendResponse(res, 200, "Booking cancelled successfully", booking);
};
