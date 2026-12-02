import { pool, type Queryable } from "../../config/db";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

export const create = async (eventId: number, attendeeId: number, tickets: number, db: Queryable) => {
  // total_price = tickets_booked * event.price, computed in exact NUMERIC math
  const result = await db.query<BookingRow>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES (
       $1::int, $2::int, $3::int,
       $3::int * (SELECT price FROM events WHERE id = $1::int),
       'confirmed'
     )
     RETURNING *`,
    [eventId, attendeeId, tickets],
  );
  return result.rows[0] as BookingRow;
};

export const adjustSeats = async (eventId: number, delta: number, db: Queryable) => {
  await db.query(
    `UPDATE events
     SET available_seats = available_seats + $1::int, updated_at = NOW()
     WHERE id = $2::int`,
    [delta, eventId],
  );
};

export const findById = async (id: number, db: Queryable, forUpdate = false) => {
  const result = await db.query<BookingRow>(
    `SELECT * FROM bookings WHERE id = $1 ${forUpdate ? "FOR UPDATE" : ""}`,
    [id],
  );
  return result.rows[0];
};

export const markCancelled = async (id: number, db: Queryable) => {
  const result = await db.query<BookingRow>(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [id],
  );
  return result.rows[0] as BookingRow;
};

export const findByAttendee = async (attendeeId: number) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );
  return result.rows;
};
