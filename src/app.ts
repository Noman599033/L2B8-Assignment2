import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import globalErrorHandler from "./middleware/error.middleware";
import { authRoute } from "./modules/auth/auth.route";
import { eventRoute } from "./modules/event/event.route";

const app: Application = express();

app.use(cors());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running!!!",
  });
});

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);

app.use(globalErrorHandler);

export default app;
