import { pool } from "../../config/db";
import { AppError } from "../../middleware/error.middleware";
import type { ICreateEventPayload } from "./event.interface";

const createEventIntoDB = async (
  payload: ICreateEventPayload,
  organizerId: number,
) => {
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

  // Standard SQL JOIN query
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


export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB
};
