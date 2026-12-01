import { pool } from "../../config/db";
import { AppError } from "../../middleware/error.middleware";
import type { ICreateEventPayload, IUpdateEventPayload } from "./event.interface";

const createEventIntoDB = async (
  payload: ICreateEventPayload,
  organizerId: number,
) => {

  if (!payload || typeof payload !== "object") {
    throw new AppError(400, "All fields are required");
  }

  const {
    title,
    description,
    category,
    date,
    location,
    total_seats,
    price,
  } = payload;

  if (
    !title ||
    !description ||
    !category ||
    !date ||
    !location ||
    total_seats === undefined ||
    price === undefined
  ) {
    throw new AppError(400, "All fields are required");
  }

  if (Number(total_seats) <= 0) {
    throw new AppError(400, "total_seats must be greater than 0");
  }

  if (Number(price) < 0) {
    throw new AppError(400, "price must be 0 or greater");
  }

  const available_seats = total_seats;

  const result = await pool.query(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizerId,
    ],
  );

  return result.rows[0];
};

const getAllEventsFromDB = async (searchQuery?: string) => {
  if (searchQuery) {
    const searchPattern = `%${searchQuery}%`;
    const result = await pool.query(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [searchPattern],
    );
    return result.rows;
  }

  const result = await pool.query(
    `SELECT * FROM events ORDER BY created_at DESC`,
  );
  return result.rows;
};

const getSingleEventFromDB = async (id: string) => {
  if (isNaN(Number(id))) {
    throw new AppError(400, "Invalid event ID");
  }

  const result = await pool.query(
    `SELECT 
       e.id,
       e.title,
       e.description,
       e.category,
       e.date,
       e.location,
       e.total_seats,
       e.available_seats,
       e.price,
       e.organizer_id,
       e.created_at,
       e.updated_at,
       u.name AS organizer_name,
       u.email AS organizer_email
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     WHERE e.id = $1`,
    [id],
  );

  if (!result.rowCount || result.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const row = result.rows[0];

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

const updateEventInDB = async (
  id: string,
  payload: IUpdateEventPayload,
  userId: number,
) => {

  if (!payload || typeof payload !== "object") {
    throw new AppError(400, "At least one field is required for update");
  }

  if (isNaN(Number(id))) {
    throw new AppError(400, "Invalid event ID");
  }

  const existingEventRes = await pool.query(
    "SELECT * FROM events WHERE id = $1",
    [id],
  );
  if (!existingEventRes.rowCount) {
    throw new AppError(404, "Event not found");
  }

  const existingEvent = existingEventRes.rows[0];

  if (existingEvent.organizer_id !== userId) {
    throw new AppError(403, "You are not authorized to update this event");
  }

  
  const { title, description, category, date, location, total_seats, price } = payload;
  if (
    title === undefined &&
    description === undefined &&
    category === undefined &&
    date === undefined &&
    location === undefined &&
    total_seats === undefined &&
    price === undefined
  ) {
    throw new AppError(400, "At least one field is required for update");
  }

  let newAvailableSeats: number | null = null;
  if (total_seats !== undefined) {
    const newTotal = Number(total_seats);
    if (newTotal <= 0) {
      throw new AppError(400, "total_seats must be greater than 0");
    }

    const soldRes = await pool.query(
      `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
       FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [id],
    );
    const sold = soldRes.rows[0].sold;

    if (newTotal < sold) {
      throw new AppError(
        400,
        "Cannot reduce total seats below already booked tickets",
      );
    }

    newAvailableSeats = newTotal - sold;
  }

  const result = await pool.query(
    `UPDATE events
     SET
       title = COALESCE($1, title),
       description = COALESCE($2, description),
       category = COALESCE($3, category),
       date = COALESCE($4, date),
       location = COALESCE($5, location),
       total_seats = COALESCE($6, total_seats),
       available_seats = COALESCE($7, available_seats),
       price = COALESCE($8, price),
       updated_at = NOW()
     WHERE id = $9
     RETURNING *`,
    [
      title ?? null,
      description ?? null,
      category ?? null,
      date ?? null,
      location ?? null,
      total_seats ?? null,
      newAvailableSeats,
      price ?? null,
      id,
    ],
  );

  return result.rows[0];
};

const deleteEventFromDB = async (id: string, userId: number) => {
  if (isNaN(Number(id))) {
    throw new AppError(400, "Invalid event ID");
  }

  const existingEventRes = await pool.query(
    `SELECT * FROM events WHERE id = $1`,
    [id],
  );

  if (!existingEventRes.rowCount || existingEventRes.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const existingEvent = existingEventRes.rows[0];

  if (existingEvent.organizer_id !== userId) {
    throw new AppError(403, "You are not authorized to delete this event");
  }

  const confirmedBookingsRes = await pool.query(
    `SELECT id FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [id],
  );

  if (confirmedBookingsRes.rowCount && confirmedBookingsRes.rowCount > 0) {
    throw new AppError(
      400,
      "Cannot delete event with active bookings",
    );
  }

  await pool.query(`DELETE FROM events WHERE id = $1`, [id]);

  return null;
};

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventInDB,
  deleteEventFromDB,
};
