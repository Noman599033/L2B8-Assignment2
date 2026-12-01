import { pool } from "../../config/db";
import { AppError } from "../../middleware/error.middleware";
import type { ICreateBookingPayload } from "./booking.interface";

const createBookingInDB = async (
  payload: ICreateBookingPayload,
  attendeeId: number,
) => {
  const { event_id, tickets_booked } = payload;

  if (!event_id || tickets_booked === undefined) {
    throw new AppError(400, "event_id and tickets_booked are required");
  }

  if (isNaN(Number(event_id))) {
    throw new AppError(400, "Invalid event_id");
  }

  if (!Number.isInteger(Number(tickets_booked)) || Number(tickets_booked) < 1) {
    throw new AppError(400, "tickets_booked must be at least 1");
  }

  const eventRes = await pool.query(`SELECT * FROM events WHERE id = $1`, [event_id]);

  if (!eventRes.rowCount || eventRes.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const event = eventRes.rows[0];

  if (event.organizer_id === attendeeId) {
    throw new AppError(403, "Organizers cannot book tickets for their own events");
  }

  if (new Date(event.date) < new Date()) {
    throw new AppError(400, "Cannot book tickets for an event that has already passed");
  }

  if (event.available_seats < Number(tickets_booked)) {
    throw new AppError(400, "Insufficient available seats for this event");
  }

  const total_price = Number(event.price) * Number(tickets_booked);

  await pool.query(
    `UPDATE events
     SET available_seats = available_seats - $1, updated_at = NOW()
     WHERE id = $2`,
    [tickets_booked, event_id],
  );

  const bookingRes = await pool.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING *`,
    [event_id, attendeeId, tickets_booked, total_price.toFixed(2)],
  );

  return bookingRes.rows[0];
};

export const bookingService = {
  createBookingInDB,
};
