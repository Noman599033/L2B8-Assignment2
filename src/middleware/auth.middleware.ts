import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/env";
import { AppError } from "./error.middleware";
import type { Role } from "../types";

const auth = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      let token = req.headers.authorization;
      if (!token) {
        throw new AppError(401, "Unauthorized access!!");
      }

      // Supports both "Bearer <token>" and raw "<token>"
      if (token.startsWith("Bearer ")) {
        token = token.split(" ")[1];
      }

      const decoded = jwt.verify(
        token as string,
        config.jwt_secret,
      ) as { id: number; role: Role };

      // Role check: if specific roles are required, verify user has permission
      if (roles.length && !roles.includes(decoded.role)) {
        throw new AppError(403, "Forbidden access!!");
      }

      req.user = decoded;
      next();
    } catch (error: any) {
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError"
      ) {
        return next(new AppError(401, "Unauthorized access!!"));
      }
      next(error);
    }
  };
};

export default auth;
