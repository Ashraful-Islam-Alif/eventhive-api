import { pool, type Queryable } from "../../config/db";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEventData {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

// Column names come from this fixed whitelist – user input only ever goes in as values.
const UPDATABLE_COLUMNS = ["title", "description", "category", "date", "location", "total_seats", "price"] as const;

export type UpdateFields = Partial<Record<(typeof UPDATABLE_COLUMNS)[number], string | number>>;

export const create = async (data: CreateEventData, organizerId: number) => {
  const result = await pool.query<EventRow>(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [data.title, data.description, data.category, data.date, data.location, data.total_seats, data.price, organizerId],
  );
  return result.rows[0] as EventRow;
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export const findAll = async (search?: string) => {
  if (search && search.trim()) {
    const pattern = `%${escapeLike(search.trim())}%`;
    const result = await pool.query<EventRow>(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [pattern],
    );
    return result.rows;
  }
  const result = await pool.query<EventRow>(`SELECT * FROM events ORDER BY created_at DESC, id DESC`);
  return result.rows;
};

export const findById = async (id: number, db: Queryable = pool, forUpdate = false): Promise<EventRow | undefined> => {
  const result = await db.query<EventRow>(`SELECT * FROM events WHERE id = $1 ${forUpdate ? "FOR UPDATE" : ""}`, [id]);
  return result.rows[0];
};

export const findOrganizer = async (organizerId: number) => {
  const result = await pool.query<{ id: number; name: string; email: string }>(
    `SELECT id, name, email FROM users WHERE id = $1`,
    [organizerId],
  );
  return result.rows[0];
};

export const sumConfirmedTickets = async (eventId: number, db: Queryable): Promise<number> => {
  const result = await db.query<{ sold: string }>(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.sold ?? 0);
};

export const hasConfirmedBookings = async (eventId: number, db: Queryable): Promise<boolean> => {
  const result = await db.query(
    `SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [eventId],
  );
  return (result.rowCount ?? 0) > 0;
};

export const update = async (id: number, fields: UpdateFields, availableSeats: number | undefined, db: Queryable) => {
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const column of UPDATABLE_COLUMNS) {
    const value = fields[column];
    if (value !== undefined) {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    }
  }
  if (availableSeats !== undefined) {
    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push(`updated_at = NOW()`);

  values.push(id);
  const result = await db.query<EventRow>(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values,
  );
  return result.rows[0] as EventRow;
};

export const remove = async (id: number, db: Queryable) => {
  await db.query(`DELETE FROM events WHERE id = $1`, [id]);
};
