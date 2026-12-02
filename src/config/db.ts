import { Pool, type PoolClient } from "pg";
import env from "./env";

export const pool = new Pool({ connectionString: env.databaseUrl });

/** Anything that can run a query: the pool itself or a transaction client. */
export type Queryable = Pick<Pool, "query"> | Pick<PoolClient, "query">;

/** Runs `fn` inside a transaction (BEGIN / COMMIT / ROLLBACK). */
export const withTransaction = async <T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};

export const initDB = async (): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id         SERIAL PRIMARY KEY,
      name       VARCHAR(255) NOT NULL,
      email      VARCHAR(255) NOT NULL UNIQUE,
      password   VARCHAR(255) NOT NULL,
      role       VARCHAR(20)  NOT NULL DEFAULT 'attendee'
                 CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id              SERIAL PRIMARY KEY,
      title           VARCHAR(255)  NOT NULL,
      description     TEXT          NOT NULL,
      category        VARCHAR(100)  NOT NULL,
      date            TIMESTAMPTZ   NOT NULL,
      location        VARCHAR(255)  NOT NULL,
      total_seats     INT           NOT NULL CHECK (total_seats > 0),
      available_seats INT           NOT NULL CHECK (available_seats >= 0),
      price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
      organizer_id    INT           NOT NULL REFERENCES users(id),
      created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
      updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
      CONSTRAINT available_not_above_total CHECK (available_seats <= total_seats)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id             SERIAL PRIMARY KEY,
      event_id       INT           NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id    INT           NOT NULL REFERENCES users(id),
      tickets_booked INT           NOT NULL CHECK (tickets_booked > 0),
      total_price    NUMERIC(10,2) NOT NULL CHECK (total_price >= 0),
      status         VARCHAR(20)   NOT NULL DEFAULT 'confirmed'
                     CHECK (status IN ('confirmed', 'cancelled')),
      created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_bookings_attendee ON bookings(attendee_id);`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings(event_id);`);
};
