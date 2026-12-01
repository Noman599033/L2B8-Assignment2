import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db";
import config from "../../config/env";
import { AppError } from "../../middleware/error.middleware";
import type { ILoginPayload, ISignupPayload } from "./auth.interface";

const signupUser = async (payload: ISignupPayload) => {
  
  if (!payload || typeof payload !== "object") {
    throw new AppError(400, "Name, email, and password are required");
  }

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

const loginUser = async (payload: ILoginPayload) => {

  if (!payload || typeof payload !== "object") {
    throw new AppError(400, "Email and password are required");
  }

  const { email, password } = payload;

  if (!email || !password) {
    throw new AppError(400, "Email and password are required");
  }

  const result = await pool.query(
    "SELECT id, name, email, password, role FROM users WHERE email = $1",
    [email],
  );

  if (!result.rowCount || result.rowCount === 0) {
    throw new AppError(401, "Invalid email or password");
  }

  const user = result.rows[0];

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    config.jwt_secret,
    { expiresIn: config.jwt_expires_in as any },
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = {
  signupUser,
  loginUser,
};
