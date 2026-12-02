import { withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type { AuthUser } from "../../types/express";
import * as eventRepository from "./event.repository";
import type { CreateEventData, UpdateFields } from "./event.repository";

export const createEvent = async (data: CreateEventData, organizerId: number) => {
  return eventRepository.create({ ...data, date: new Date(data.date).toISOString() }, organizerId);
};

export const getAllEvents = async (search?: string) => eventRepository.findAll(search);

export const getEventById = async (id: number) => {
  const event = await eventRepository.findById(id);
  if (!event) throw new AppError(404, "Event not found");

  const organizer = await eventRepository.findOrganizer(event.organizer_id);
  const { created_at, updated_at, ...rest } = event;
  return { ...rest, organizer: organizer ?? null, created_at, updated_at };
};

const assertOwner = (event: eventRepository.EventRow, user: AuthUser) => {
  if (user.role !== "organizer" || event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden: you can only manage your own events");
  }
};

export const updateEvent = async (id: number, user: AuthUser, body: UpdateFields) => {
  return withTransaction(async (client) => {
    // Lock the row so concurrent bookings cannot change the sold count mid-update
    const event = await eventRepository.findById(id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    assertOwner(event, user);

    let availableSeats: number | undefined;
    if (typeof body.total_seats === "number") {
      const sold = await eventRepository.sumConfirmedTickets(id, client);
      availableSeats = body.total_seats - sold;
      if (availableSeats < 0) {
        throw new AppError(400, "total_seats cannot be lower than the number of tickets already sold");
      }
    }

    const fields: UpdateFields = { ...body };
    if (typeof fields.date === "string") {
      fields.date = new Date(fields.date).toISOString();
    }
    return eventRepository.update(id, fields, availableSeats, client);
  });
};

export const deleteEvent = async (id: number, user: AuthUser) => {
  await withTransaction(async (client) => {
    const event = await eventRepository.findById(id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    assertOwner(event, user);

    if (await eventRepository.hasConfirmedBookings(id, client)) {
      throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    }
    // Remaining cancelled bookings are removed by ON DELETE CASCADE
    await eventRepository.remove(id, client);
  });
};
