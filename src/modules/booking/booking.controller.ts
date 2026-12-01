import type { NextFunction, Request, Response } from "express";
import { bookingService } from "./booking.service";
import sendResponse from "../../utils/sendResponse";

const createBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const attendeeId = req.user!.id;
    const result = await bookingService.createBookingInDB(req.body, attendeeId);

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Tickets booked successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const bookingController = {
  createBooking,
};
