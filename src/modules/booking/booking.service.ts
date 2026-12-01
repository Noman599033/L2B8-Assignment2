import { pool } from "../../config/db";
import { AppError } from "../../middleware/error.middleware";
import type { ICreateBookingPayload } from "./booking.interface";

const createBookingInDB = async (
  payload: ICreateBookingPayload,
  attendeeId: number,
) => {

  if (!payload || typeof payload !== "object") {
    throw new AppError(400, "event id and tickets booked are required");
  }

  const { event_id, tickets_booked } = payload;

  if (!event_id || tickets_booked === undefined) {
    throw new AppError(400, "event id and tickets booked are required");
  }

  if (isNaN(Number(event_id))) {
    throw new AppError(400, "Invalid event id");
  }

  if (!Number.isInteger(Number(tickets_booked)) || Number(tickets_booked) < 1) {
    throw new AppError(400, "tickets booked must be at least 1");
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

const getUserBookingsFromDB = async (attendeeId: number) => {
  const result = await pool.query(
    `SELECT
       b.id,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at,
       e.id AS event_id,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location
     FROM bookings b
     JOIN events e ON b.event_id = e.id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [attendeeId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

const cancelBookingInDB = async (bookingId: string, attendeeId: number) => {
  if (isNaN(Number(bookingId))) {
    throw new AppError(400, "Invalid booking ID");
  }

  const bookingRes = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [
    bookingId,
  ]);

  if (!bookingRes.rowCount || bookingRes.rowCount === 0) {
    throw new AppError(404, "Booking not found");
  }

  const booking = bookingRes.rows[0];

  if (booking.attendee_id !== attendeeId) {
    throw new AppError(403, "You are not authorized to cancel this booking");
  }

  if (booking.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }

  const eventRes = await pool.query(`SELECT date FROM events WHERE id = $1`, [
    booking.event_id,
  ]);

  if (
    eventRes.rowCount &&
    eventRes.rowCount > 0 &&
    new Date(eventRes.rows[0].date) < new Date()
  ) {
    throw new AppError(
      400,
      "Cannot cancel booking after the event has already passed",
    );
  }

  const updatedBookingRes = await pool.query(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [bookingId],
  );

  await pool.query(
    `UPDATE events
     SET available_seats = available_seats + $1, updated_at = NOW()
     WHERE id = $2`,
    [booking.tickets_booked, booking.event_id],
  );

  return updatedBookingRes.rows[0];
};

export const bookingService = {
  createBookingInDB,
  getUserBookingsFromDB,
  cancelBookingInDB,
};
