import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db";
import config from "../../config/env";
import { AppError } from "../../middleware/error.middleware";
import type { ISignupPayload } from "./auth.interface";

const signupUser = async (payload: ISignupPayload) => {
  const { name, email, password, role = "attendee" } = payload;

  if (!name || !email || !password) {
    throw new AppError(400, "Name, email, and password are required");
  }

  if (role !== "attendee" && role !== "organizer") {
    throw new AppError(400, "Role must be either attendee or organizer");
  }

  const existingUser = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [email],
  );

  if (existingUser.rowCount && existingUser.rowCount > 0) {
    throw new AppError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role],
  );

  return result.rows[0];
};

export const authService = {
  signupUser
};
