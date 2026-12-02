import express from "express";
import cors from "cors";
import landlordRoutes from "./routes/landlordroutes.js";
import listingRoutes from "./routes/ListingRoutes.js";
import viewingRoutes from "./routes/viewingroutes.js";
import authRoutes from "./routes/authroutes.js";
import messageRoutes from "./routes/messageroutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/v1/uploads", uploadRoutes);
app.use("/uploads", express.static("uploads"));

app.get("/", (req, res) => {
  res.send("RentDirect API is running");
});
                                                                                                                                                                                                                                                                                                    
app.use("/v1/landlords", landlordRoutes);
app.use("/v1/listings", listingRoutes);
app.use("/v1", viewingRoutes);
app.use("/v1/auth", authRoutes);
app.use("/v1/messages", messageRoutes);
export default app;