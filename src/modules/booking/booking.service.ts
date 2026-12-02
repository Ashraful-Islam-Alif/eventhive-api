import { withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import * as eventRepository from "../event/event.repository";
import * as bookingRepository from "./booking.repository";

export const bookTickets = async (userId: number, eventId: number, ticketsBooked: number) => {
  return withTransaction(async (client) => {
    // Row lock prevents concurrent bookings from overselling seats
    const event = await eventRepository.findById(eventId, client, true);
    if (!event) throw new AppError(404, "Event not found");

    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }
    if (event.available_seats < ticketsBooked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await bookingRepository.adjustSeats(eventId, -ticketsBooked, client);
    return bookingRepository.create(eventId, userId, ticketsBooked, client);
  });
};

export const getUserBookings = async (userId: number) => {
  const rows = await bookingRepository.findByAttendee(userId);
  return rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

export const cancelBooking = async (userId: number, bookingId: number) => {
  return withTransaction(async (client) => {
    const booking = await bookingRepository.findById(bookingId, client, true);
    if (!booking) throw new AppError(404, "Booking not found");
    if (booking.attendee_id !== userId) {
      throw new AppError(403, "Forbidden: this booking belongs to another user");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    const event = await eventRepository.findById(booking.event_id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    const cancelled = await bookingRepository.markCancelled(bookingId, client);
    await bookingRepository.adjustSeats(booking.event_id, booking.tickets_booked, client);
    return cancelled;
  });
};
