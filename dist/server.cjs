import { createRequire } from 'module';
const require = createRequire(import.meta.url);
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);

// src/app.ts
var import_express4 = __toESM(require("express"), 1);

// src/config/db.ts
var import_pg = require("pg");

// src/config/env.ts
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var required = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};
var env = {
  port: Number(process.env.PORT) || 5e3,
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d"
};
var env_default = env;

// src/config/db.ts
var pool = new import_pg.Pool({ connectionString: env_default.databaseUrl });
var withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => void 0);
    throw error;
  } finally {
    client.release();
  }
};
var initDB = async () => {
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

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
};

// src/middleware/error.middleware.ts
var notFoundHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};
var errorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...err.errors ? { errors: err.errors } : {}
    });
  }
  const e = err;
  if (e?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: [{ field: "body", message: "Malformed JSON in request body" }]
    });
  }
  if (e?.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Payload too large" });
  }
  if (e?.code === "23505") {
    return res.status(409).json({ success: false, message: "Resource already exists" });
  }
  if (e?.code === "23514" || e?.code === "23503" || e?.code === "22P02") {
    return res.status(400).json({ success: false, message: "Invalid data provided" });
  }
  console.error(err);
  return res.status(500).json({ success: false, message: "Internal Server Error" });
};

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/middleware/validate.middleware.ts
var toFieldErrors = (error) => error.issues.map((issue) => ({
  field: issue.path.join(".") || "body",
  message: issue.message
}));
var validate = (schema, source = "body") => {
  return (req, _res, next) => {
    const input = source === "body" ? req.body ?? {} : req[source];
    const result = schema.safeParse(input);
    if (!result.success) {
      throw new AppError(400, "Validation Error", toFieldErrors(result.error));
    }
    if (source === "body") req.body = result.data;
    next();
  };
};

// src/utils/sendResponse.ts
var sendResponse = (res, statusCode, message, data) => {
  return res.status(statusCode).json({ success: true, message, data });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.service.ts
var import_bcryptjs = __toESM(require("bcryptjs"), 1);

// src/utils/jwt.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"), 1);
var signToken = (payload) => import_jsonwebtoken.default.sign(payload, env_default.jwtSecret, {
  expiresIn: env_default.jwtExpiresIn
});
var verifyToken = (token) => {
  try {
    const decoded = import_jsonwebtoken.default.verify(token, env_default.jwtSecret);
    if (typeof decoded === "string") return null;
    const { id, role } = decoded;
    if (typeof id !== "number" || role !== "attendee" && role !== "organizer") {
      return null;
    }
    return { id, role };
  } catch {
    return null;
  }
};

// src/modules/auth/auth.repository.ts
var findByEmail = async (email) => {
  const result = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return result.rows[0];
};
var createUser = async (name, email, hashedPassword, role) => {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role]
  );
  return result.rows[0];
};

// src/modules/auth/auth.service.ts
var SALT_ROUNDS = 10;
var signup = async (input) => {
  const existing = await findByEmail(input.email);
  if (existing) throw new AppError(409, "Email is already registered");
  const hashed = await import_bcryptjs.default.hash(input.password, SALT_ROUNDS);
  try {
    return await createUser(input.name, input.email, hashed, input.role ?? "attendee");
  } catch (error) {
    if (error.code === "23505") {
      throw new AppError(409, "Email is already registered");
    }
    throw error;
  }
};
var login = async (email, password) => {
  const user = await findByEmail(email);
  const valid = user ? await import_bcryptjs.default.compare(password, user.password) : false;
  if (!user || !valid) throw new AppError(401, "Invalid email or password");
  const token = signToken({ id: user.id, role: user.role });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
};

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res) => {
  const user = await signup(req.body);
  sendResponse_default(res, 201, "User registered successfully", user);
};
var login2 = async (req, res) => {
  const { email, password } = req.body;
  const data = await login(email, password);
  sendResponse_default(res, 200, "Login successful", data);
};

// src/modules/auth/auth.validation.ts
var import_zod = require("zod");
var requiredString = (name) => import_zod.z.string({ required_error: `${name} is required`, invalid_type_error: `${name} must be a string` }).trim().min(1, `${name} is required`);
var signupSchema = import_zod.z.object({
  name: requiredString("name").max(255, "name is too long"),
  email: requiredString("email").email("Invalid email address").max(255).toLowerCase(),
  password: import_zod.z.string({ required_error: "password is required", invalid_type_error: "password must be a string" }).min(6, "password must be at least 6 characters").max(72, "password must be at most 72 characters"),
  role: import_zod.z.enum(["attendee", "organizer"], {
    errorMap: () => ({ message: "role must be either attendee or organizer" })
  }).optional()
});
var loginSchema = import_zod.z.object({
  email: requiredString("email").email("Invalid email address").toLowerCase(),
  password: import_zod.z.string({ required_error: "password is required", invalid_type_error: "password must be a string" }).min(1, "password is required")
});

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", validate(signupSchema), signup2);
router.post("/login", validate(loginSchema), login2);
var authRoutes = router;

// src/modules/booking/booking.route.ts
var import_express2 = require("express");

// src/middleware/auth.middleware.ts
var extractToken = (header) => {
  if (!header) return null;
  const value = header.trim();
  if (!value) return null;
  const match = /^Bearer\s+(.+)$/i.exec(value);
  const token = (match ? match[1] : value)?.trim();
  return token ? token : null;
};
var auth = (...roles) => {
  return (req, _res, next) => {
    const token = extractToken(req.headers.authorization);
    if (!token) throw new AppError(401, "Unauthorized: token is missing");
    const user = verifyToken(token);
    if (!user) throw new AppError(401, "Unauthorized: invalid or expired token");
    if (roles.length > 0 && !roles.includes(user.role)) {
      throw new AppError(403, "Forbidden: you do not have permission");
    }
    req.user = user;
    next();
  };
};

// src/modules/event/event.repository.ts
var UPDATABLE_COLUMNS = ["title", "description", "category", "date", "location", "total_seats", "price"];
var create = async (data, organizerId) => {
  const result = await pool.query(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [data.title, data.description, data.category, data.date, data.location, data.total_seats, data.price, organizerId]
  );
  return result.rows[0];
};
var escapeLike = (value) => value.replace(/[\\%_]/g, (c) => `\\${c}`);
var findAll = async (search) => {
  if (search && search.trim()) {
    const pattern = `%${escapeLike(search.trim())}%`;
    const result2 = await pool.query(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [pattern]
    );
    return result2.rows;
  }
  const result = await pool.query(`SELECT * FROM events ORDER BY created_at DESC, id DESC`);
  return result.rows;
};
var findById = async (id, db = pool, forUpdate = false) => {
  const result = await db.query(`SELECT * FROM events WHERE id = $1 ${forUpdate ? "FOR UPDATE" : ""}`, [id]);
  return result.rows[0];
};
var findOrganizer = async (organizerId) => {
  const result = await pool.query(
    `SELECT id, name, email FROM users WHERE id = $1`,
    [organizerId]
  );
  return result.rows[0];
};
var sumConfirmedTickets = async (eventId, db) => {
  const result = await db.query(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return Number(result.rows[0]?.sold ?? 0);
};
var hasConfirmedBookings = async (eventId, db) => {
  const result = await db.query(
    `SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [eventId]
  );
  return (result.rowCount ?? 0) > 0;
};
var update = async (id, fields, availableSeats, db) => {
  const sets = [];
  const values = [];
  for (const column of UPDATABLE_COLUMNS) {
    const value = fields[column];
    if (value !== void 0) {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    }
  }
  if (availableSeats !== void 0) {
    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push(`updated_at = NOW()`);
  values.push(id);
  const result = await db.query(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return result.rows[0];
};
var remove = async (id, db) => {
  await db.query(`DELETE FROM events WHERE id = $1`, [id]);
};

// src/modules/booking/booking.repository.ts
var create2 = async (eventId, attendeeId, tickets, db) => {
  const result = await db.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES (
       $1::int, $2::int, $3::int,
       $3::int * (SELECT price FROM events WHERE id = $1::int),
       'confirmed'
     )
     RETURNING *`,
    [eventId, attendeeId, tickets]
  );
  return result.rows[0];
};
var adjustSeats = async (eventId, delta, db) => {
  await db.query(
    `UPDATE events
     SET available_seats = available_seats + $1::int, updated_at = NOW()
     WHERE id = $2::int`,
    [delta, eventId]
  );
};
var findById2 = async (id, db, forUpdate = false) => {
  const result = await db.query(
    `SELECT * FROM bookings WHERE id = $1 ${forUpdate ? "FOR UPDATE" : ""}`,
    [id]
  );
  return result.rows[0];
};
var markCancelled = async (id, db) => {
  const result = await db.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [id]
  );
  return result.rows[0];
};
var findByAttendee = async (attendeeId) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
  );
  return result.rows;
};

// src/modules/booking/booking.service.ts
var bookTickets = async (userId, eventId, ticketsBooked) => {
  return withTransaction(async (client) => {
    const event = await findById(eventId, client, true);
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
    await adjustSeats(eventId, -ticketsBooked, client);
    return create2(eventId, userId, ticketsBooked, client);
  });
};
var getUserBookings = async (userId) => {
  const rows = await findByAttendee(userId);
  return rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at
  }));
};
var cancelBooking = async (userId, bookingId) => {
  return withTransaction(async (client) => {
    const booking = await findById2(bookingId, client, true);
    if (!booking) throw new AppError(404, "Booking not found");
    if (booking.attendee_id !== userId) {
      throw new AppError(403, "Forbidden: this booking belongs to another user");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    const event = await findById(booking.event_id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }
    const cancelled = await markCancelled(bookingId, client);
    await adjustSeats(booking.event_id, booking.tickets_booked, client);
    return cancelled;
  });
};

// src/modules/booking/booking.controller.ts
var bookTickets2 = async (req, res) => {
  const { event_id, tickets_booked } = req.body;
  const booking = await bookTickets(req.user.id, event_id, tickets_booked);
  sendResponse_default(res, 201, "Tickets booked successfully", booking);
};
var getUserBookings2 = async (req, res) => {
  const bookings = await getUserBookings(req.user.id);
  sendResponse_default(res, 200, "Bookings retrieved successfully", bookings);
};
var cancelBooking2 = async (req, res) => {
  const booking = await cancelBooking(req.user.id, Number(req.params.id));
  sendResponse_default(res, 200, "Booking cancelled successfully", booking);
};

// src/modules/booking/booking.validation.ts
var import_zod2 = require("zod");
var createBookingSchema = import_zod2.z.object({
  event_id: import_zod2.z.number({ required_error: "event_id is required", invalid_type_error: "event_id must be a number" }).int("event_id must be an integer").min(1, "event_id must be a positive integer").max(2147483647, "event_id is too large"),
  tickets_booked: import_zod2.z.number({
    required_error: "tickets_booked is required",
    invalid_type_error: "tickets_booked must be a number"
  }).int("tickets_booked must be an integer").min(1, "Must be at least 1").max(2147483647, "tickets_booked is too large")
});
var bookingIdSchema = import_zod2.z.object({
  id: import_zod2.z.string().regex(/^[1-9]\d{0,9}$/, "id must be a positive integer").refine((v) => Number(v) <= 2147483647, "id must be a positive integer")
});

// src/modules/booking/booking.route.ts
var router2 = (0, import_express2.Router)();
router2.post("/", auth(), validate(createBookingSchema), bookTickets2);
router2.get("/", auth(), getUserBookings2);
router2.patch("/:id/cancel", auth(), validate(bookingIdSchema, "params"), cancelBooking2);
var bookingRoutes = router2;

// src/modules/event/event.route.ts
var import_express3 = require("express");

// src/modules/event/event.service.ts
var createEvent = async (data, organizerId) => {
  return create({ ...data, date: new Date(data.date).toISOString() }, organizerId);
};
var getAllEvents = async (search) => findAll(search);
var getEventById = async (id) => {
  const event = await findById(id);
  if (!event) throw new AppError(404, "Event not found");
  const organizer = await findOrganizer(event.organizer_id);
  const { created_at, updated_at, ...rest } = event;
  return { ...rest, organizer: organizer ?? null, created_at, updated_at };
};
var assertOwner = (event, user) => {
  if (user.role !== "organizer" || event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden: you can only manage your own events");
  }
};
var updateEvent = async (id, user, body) => {
  return withTransaction(async (client) => {
    const event = await findById(id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    assertOwner(event, user);
    let availableSeats;
    if (typeof body.total_seats === "number") {
      const sold = await sumConfirmedTickets(id, client);
      availableSeats = body.total_seats - sold;
      if (availableSeats < 0) {
        throw new AppError(400, "total_seats cannot be lower than the number of tickets already sold");
      }
    }
    const fields = { ...body };
    if (typeof fields.date === "string") {
      fields.date = new Date(fields.date).toISOString();
    }
    return update(id, fields, availableSeats, client);
  });
};
var deleteEvent = async (id, user) => {
  await withTransaction(async (client) => {
    const event = await findById(id, client, true);
    if (!event) throw new AppError(404, "Event not found");
    assertOwner(event, user);
    if (await hasConfirmedBookings(id, client)) {
      throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    }
    await remove(id, client);
  });
};

// src/modules/event/event.controller.ts
var createEvent2 = async (req, res) => {
  const event = await createEvent(req.body, req.user.id);
  sendResponse_default(res, 201, "Event created successfully", event);
};
var getAllEvents2 = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : void 0;
  const events = await getAllEvents(search);
  sendResponse_default(res, 200, "Events retrieved successfully", events);
};
var getEventById2 = async (req, res) => {
  const event = await getEventById(Number(req.params.id));
  sendResponse_default(res, 200, "Event retrieved successfully", event);
};
var updateEvent2 = async (req, res) => {
  const event = await updateEvent(Number(req.params.id), req.user, req.body);
  sendResponse_default(res, 200, "Event updated successfully", event);
};
var deleteEvent2 = async (req, res) => {
  await deleteEvent(Number(req.params.id), req.user);
  sendResponse_default(res, 200, "Event deleted successfully", null);
};

// src/modules/event/event.validation.ts
var import_zod3 = require("zod");
var text = (name, max) => import_zod3.z.string({ required_error: `${name} is required`, invalid_type_error: `${name} must be a string` }).trim().min(1, `${name} is required`).max(max, `${name} is too long`);
var dateField = import_zod3.z.string({ required_error: "date is required", invalid_type_error: "date must be an ISO date string" }).refine((v) => !Number.isNaN(Date.parse(v)), "date must be a valid date");
var totalSeats = import_zod3.z.number({ required_error: "total_seats is required", invalid_type_error: "total_seats must be a number" }).int("total_seats must be an integer").min(1, "total_seats must be greater than 0").max(2147483647, "total_seats is too large");
var price = import_zod3.z.number({ required_error: "price is required", invalid_type_error: "price must be a number" }).finite("price must be a valid number").min(0, "price must be 0 or greater").max(9999999999e-2, "price is too large");
var createEventSchema = import_zod3.z.object({
  title: text("title", 255),
  description: text("description", 1e4),
  category: text("category", 100),
  date: dateField,
  location: text("location", 255),
  total_seats: totalSeats,
  price
});
var updateEventSchema = import_zod3.z.object({
  title: text("title", 255).optional(),
  description: text("description", 1e4).optional(),
  category: text("category", 100).optional(),
  date: dateField.optional(),
  location: text("location", 255).optional(),
  total_seats: totalSeats.optional(),
  price: price.optional()
}).refine((obj) => Object.values(obj).some((v) => v !== void 0), {
  message: "At least one updatable field is required",
  path: ["body"]
});
var idParamSchema = import_zod3.z.object({
  id: import_zod3.z.string().regex(/^[1-9]\d{0,9}$/, "id must be a positive integer").refine((v) => Number(v) <= 2147483647, "id must be a positive integer")
});
var listQuerySchema = import_zod3.z.object({
  search: import_zod3.z.string({ invalid_type_error: "search must be a string" }).optional()
});

// src/modules/event/event.route.ts
var router3 = (0, import_express3.Router)();
router3.post("/", auth("organizer"), validate(createEventSchema), createEvent2);
router3.get("/", validate(listQuerySchema, "query"), getAllEvents2);
router3.get("/:id", validate(idParamSchema, "params"), getEventById2);
router3.patch(
  "/:id",
  auth(),
  validate(idParamSchema, "params"),
  validate(updateEventSchema),
  updateEvent2
);
router3.delete("/:id", auth(), validate(idParamSchema, "params"), deleteEvent2);
var eventRoutes = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use(import_express4.default.json());
var dbReady = null;
app.use(async (_req, _res, next) => {
  try {
    dbReady ??= initDB().catch((error) => {
      dbReady = null;
      throw error;
    });
    await dbReady;
    next();
  } catch (error) {
    next(error);
  }
});
app.get("/", (_req, res) => {
  res.status(200).json({ success: true, message: "EventHive API is running" });
});
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use(notFoundHandler);
app.use(errorHandler);
var app_default = app;

// src/server.ts
if (!process.env.VERCEL) {
  app_default.listen(env_default.port, () => {
    console.log(`EventHive API listening on port ${env_default.port}`);
  });
}
var server_default = app_default;
//# sourceMappingURL=server.cjs.map