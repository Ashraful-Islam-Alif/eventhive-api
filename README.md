# 🎉 EventHive API

Event & ticket booking backend: organizers publish events, attendees book seats with automatic availability validation and price calculation.

**Stack:** Node.js 22 · TypeScript (strict) · Express 5 · PostgreSQL (`pg` Pool, raw parameterized SQL, no ORM) · JWT · bcrypt hashing · Zod validation

## 🔗 Links

|                 |                                                        |
| --------------- | ------------------------------------------------------ |
| GitHub repo     | `https://github.com/<your-username>/eventhive-api`     |
| Live deployment | `https://<your-app>.onrender.com`                      |
| Interview video | `https://drive.google.com/...` _(or YouTube unlisted)_ |

> Replace the placeholders above after you push, deploy and record the video.

## 🏗️ Architecture

Feature-based, layered: `route → controller → service → repository`.

```text
src/
├── app.ts / server.ts
├── config/        env.ts, db.ts (Pool, transactions, schema bootstrap)
├── middleware/    auth (JWT + RBAC), validate (Zod), error (central handler)
├── types/         express.d.ts (req.user typing)
├── utils/         AppError, sendResponse, jwt
└── modules/
    ├── auth/      signup, login
    ├── event/     CRUD + search
    └── booking/   book, list, cancel
```

Key design points

- **Parameterized queries only** (`$1, $2…`). The dynamic `UPDATE` builds its `SET` clause from a fixed column whitelist; user input is only ever a bound value. `ILIKE` wildcards in `search` are escaped.
- **Transactions + row locks** (`SELECT … FOR UPDATE`) for booking, cancelling, event update and delete, so seats can never be oversold.
- **DB-level integrity:** `CHECK`, `UNIQUE`, `NOT NULL`, foreign keys; `bookings.event_id` is `ON DELETE CASCADE`.
- **Central error handling:** custom `AppError` + one 4-argument middleware. Express 5 forwards rejected async handlers automatically. No stack traces / raw SQL errors are returned.
- Tables are created automatically on first request (`CREATE TABLE IF NOT EXISTS`).

## ⚙️ Setup

```bash
npm install
cp .env.example .env     # fill in DATABASE_URL and JWT_SECRET
npm run dev              # http://localhost:5000
# production
npm run build && npm start
```

`.env.example`

```env
PORT=5000
DATABASE_URL=postgresql://neondb_owner:npg_9nFzsL3JQCld@ep-fancy-hat-bez366lk-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
JWT_SECRET=b3d2f76b0bdb58915daf7fdd323d491da8c223c6dae4c764474479e52e0b2120f2a5da3c9b662a1f54b12e25e092ecd8
JWT_EXPIRES_IN=7d
```

### Deploy (Render + NeonDB)

1. Create a free Postgres DB on Neon/Supabase and copy its connection string.
2. Render → New Web Service → connect the repo.
   Build command: `npm install && npm run build` · Start command: `npm start`
3. Add env vars `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`.
   (`vercel.json` is included if you prefer Vercel.)

## 🔐 Authentication

Protected endpoints accept `Authorization: Bearer <token>` **or** `Authorization: <token>`. JWT payload: `{ "id", "role" }`.
Missing/invalid/expired token → `401`; wrong role → `403`.

## 📚 API Reference (base path `/api/v1`)

Success shape: `{ "success": true, "message": "...", "data": ... }`
Error shape: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`

| #   | Method & Path                | Access                 | Success |
| --- | ---------------------------- | ---------------------- | ------- |
| 1   | `POST /auth/signup`          | Public                 | 201     |
| 2   | `POST /auth/login`           | Public                 | 200     |
| 3   | `POST /events`               | organizer              | 201     |
| 4   | `GET /events?search=`        | Public                 | 200     |
| 5   | `GET /events/:id`            | Public                 | 200     |
| 6   | `PATCH /events/:id`          | owner organizer        | 200     |
| 7   | `DELETE /events/:id`         | owner organizer        | 200     |
| 8   | `POST /bookings`             | any authenticated user | 201     |
| 9   | `GET /bookings`              | any authenticated user | 200     |
| 10  | `PATCH /bookings/:id/cancel` | booking owner          | 200     |

### 1. `POST /auth/signup`

Body: `{ "name", "email", "password", "role"? }` (`role`: `attendee` default | `organizer`).
Errors: `400` validation · `409` email exists. Response never contains `password`.

### 2. `POST /auth/login`

Body: `{ "email", "password" }` → `data: { token, user: { id, name, email, role } }`.
Errors: `400` validation · `401` invalid email or password (same message for both).

### 3. `POST /events`

Body: `title, description, category, date (ISO), location, total_seats (>0), price (>=0)`.
`organizer_id` comes from the token; `available_seats = total_seats`.
Errors: `400` · `401` · `403` not an organizer.

### 4. `GET /events`

Optional `search` → case-insensitive partial match on title or description. Newest first. Empty result → `200` with `[]`.

### 5. `GET /events/:id`

Returns the event plus `organizer: { id, name, email }`. Errors: `400` invalid id · `404`.

### 6. `PATCH /events/:id`

Any of `title, description, category, date, location, total_seats, price` (at least one).
If `total_seats` is sent: `available_seats = total_seats − confirmed tickets sold` (negative → `400`). Otherwise `available_seats` is unchanged.
Errors: `400` · `401` · `403` not the owner · `404`.

### 7. `DELETE /events/:id`

Blocked with `400` if any `confirmed` booking exists; cancelled bookings are cascade-deleted. Response `data: null`.
Errors: `400` · `401` · `403` · `404`.

### 8. `POST /bookings`

Body: `{ "event_id", "tickets_booked" }`. Rules, in order: event exists (`404`) → not own event (`403`) → event not in the past (`400`) → enough seats (`400`) → `total_price = price × tickets` → decrement seats and insert `confirmed` booking.

### 9. `GET /bookings`

Own bookings, newest first, each with nested `event: { id, title, date, location }`.

### 10. `PATCH /bookings/:id/cancel`

`404` not found → `403` not yours → `409` already cancelled → `400` event already started → status `cancelled` and seats restored.

## 🎤 Interview Video

Questions answered: _(pick 2, e.g. JWT Authentication Flow, SQL Injection & Parameterized Queries)_ — link above.
