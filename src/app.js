import express from "express";
import cors from "cors";
import landlordRoutes from "./routes/landlordroutes.js";
import listingRoutes from "./routes/listingroutes.js";
import viewingRoutes from "./routes/viewingroutes.js";
import authRoutes from "./routes/authroutes.js";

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

export default app;