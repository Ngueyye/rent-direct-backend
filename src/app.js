import express from "express";
import cors from "cors";
import landlordRoutes from "./routes/landlordRoutes.js";
import listingRoutes from "./routes/listingRoutes.js";
import authroutes from "./routes/authroutes.js";
import viewingRoutes from "./routes/viewingRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("RentDirect API is running");
});

app.use("/v1/landlords", landlordRoutes);
app.use("/v1/listings", listingRoutes);
app.use("/v1/auth", authroutes);
app.use("/v1", viewingRoutes);

export default app;