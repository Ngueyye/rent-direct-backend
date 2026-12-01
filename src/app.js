import express from "express";
import cors from "cors";
import landlordRoutes from "./routes/landlordRoutes.js";
import listingRoutes from "./routes/listingRoutes.js";
import viewingRoutes from "./routes/viewingRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import messageRoutes from "./routes/messageroutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("RentDirect API is running");
});

app.use("/v1/landlords", landlordRoutes);
app.use("/v1/listings", listingRoutes);
app.use("/v1", viewingRoutes);
app.use("/v1/auth", authRoutes);
app.use("/v1/messages", messageRoutes);
export default app;