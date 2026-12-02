import express, { type Application, type NextFunction, type Request, type Response } from "express";
import { initDB } from "./config/db";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { authRoutes } from "./modules/auth/auth.route";
import { bookingRoutes } from "./modules/booking/booking.route";
import { eventRoutes } from "./modules/event/event.route";

const app: Application = express();

app.use(express.json());

// Make sure tables exist before the first request is served (works for both
// long-running servers and serverless cold starts). Runs once.
let dbReady: Promise<void> | null = null;
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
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

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "EventHive API is running" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
