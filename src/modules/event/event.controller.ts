import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import * as eventService from "./event.service";

export const createEvent = async (req: Request, res: Response) => {
  const event = await eventService.createEvent(req.body, req.user!.id);
  sendResponse(res, 201, "Event created successfully", event);
};

export const getAllEvents = async (req: Request, res: Response) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const events = await eventService.getAllEvents(search);
  sendResponse(res, 200, "Events retrieved successfully", events);
};

export const getEventById = async (req: Request, res: Response) => {
  const event = await eventService.getEventById(Number(req.params.id));
  sendResponse(res, 200, "Event retrieved successfully", event);
};

export const updateEvent = async (req: Request, res: Response) => {
  const event = await eventService.updateEvent(Number(req.params.id), req.user!, req.body);
  sendResponse(res, 200, "Event updated successfully", event);
};

export const deleteEvent = async (req: Request, res: Response) => {
  await eventService.deleteEvent(Number(req.params.id), req.user!);
  sendResponse(res, 200, "Event deleted successfully", null);
};
