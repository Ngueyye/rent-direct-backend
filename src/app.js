import express from "express";
import { normalizeAction } from "./middleware/normalizeaction.js";
import videoUploadRoutes from "./routes/videoupload.routes.js";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./swagger.js";
import landlordRoutes from "./routes/landlordRoutes.js";
import listingRoutes from "./routes/listingroutes.js";
import viewingRoutes from "./routes/viewingRoutes.js";
import authRoutes from "./routes/authroutes.js";
import userRoutes from "./routes/userRoutes.js";
import messageRoutes from "./routes/messageroutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import reviewRoutes from "./routes/review.routes.js";
import reportRoutes from "./routes/report.routes.js";
import feedbackRoutes from "./routes/feedback.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import bookingActionRoutes from "./routes/bookingactions.routes.js"

const app = express();

app.use(cors());
app.use(express.json());
app.use(normalizeAction);
app.use("/uploads", express.static("uploads"));

app.get("/", (req, res) => {
  res.send("RentDirect API is running");
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/v1/landlords", landlordRoutes);
app.use("/v1/listings", listingRoutes);
app.use("/v1/messages", messageRoutes);
app.use("/v1/auth", authRoutes);
app.use("/v1/users", userRoutes);
app.use("/v1", viewingRoutes);
app.use("/v1", reviewRoutes);
app.use("/v1", reportRoutes);
app.use("/v1", feedbackRoutes);
app.use("/v1/admin", adminRoutes);
app.use("/v1/uploads", uploadRoutes);
app.use("/v1/uploads", videoUploadRoutes);
app.use("/v1", bookingActionRoutes);
app.use((req, res) => {
  res.status(404).json({ status: "error", message: "Route not found" });
});

export default app;
