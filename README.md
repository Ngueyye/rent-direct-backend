# RentDirect Backend

Backend API for **RentDirect**, a rental-listing platform built with Node.js, Express, and MongoDB/Mongoose using ES Modules (`import` / `export`). It supports listing creation and search/filtering, listing status management, image uploads, landlord verification submissions, automated viewing reminders, and SMS OTP authentication with JWT issuance.

## Tech Stack

- Node.js (LTS)
- Express (ES Modules)
- MongoDB & Mongoose
- JSON Web Tokens (`jsonwebtoken`) & `express-rate-limit`
- `multer` & `sharp` (file/image uploads and processing)
- `node-cron` (scheduled viewing reminders)
- `cors` & `nodemon`

## Prerequisites

- Git
- Node.js and npm
- MongoDB (local instance or MongoDB Atlas cluster)
- An API client such as `curl`, Postman, or Thunder Client

## Installation

```bash
git clone [https://github.com/Ngueyye/rent-direct-backend.git](https://github.com/Ngueyye/rent-direct-backend.git)
cd rent-direct-backend
npm install

Create a .env file in the project root (never commit .env or credentials):

Code snippet
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

PORT is optional (defaults to 5000).

MONGO_URI is required. For MongoDB Atlas, ensure your database user credentials and network IP access are allowlisted.

JWT_SECRET and JWT_EXPIRES_IN sign and verify Bearer tokens issued upon OTP verification.

Running the Project
Start the development server with automatic restarts:

Bash
npm run dev

Start the server without nodemon:

Bash
npm start
The server connects to MongoDB before listening on http://localhost:5000 and logs:

Plaintext
MongoDB connected
MongoDB connected successfully
Viewing reminder job started. Runs every 15 minutes.
Server running on port 5000

All API routes are prefixed with /v1.

Project Structure
rent-direct-backend/
├── .env.example
├── .gitignore
├── package.json
└── src/
    ├── app.js                  # Express app, middleware, and /v1 route mounts
    ├── server.js               # Environment loading, DB connection, and HTTP listener
    ├── config/                 # Database configuration
    ├── controllers/            # Request handlers (auth/OTP, listings, uploads, viewings, etc.)
    ├── middleware/             # Rate limiter, JWT auth (protect / restrictTo), upload middleware
    ├── models/                 # Mongoose schemas (User, Otp, Listing, Viewing, Notification, etc.)
    ├── routes/                 # Express routers (/v1/auth, /v1/listings, /v1/landlords, /v1/uploads, etc.)
    └── utils/                  # Constants, notifications, cron reminders, and helpers

    Response & Data Conventions
Success response: { "status": "success", "data": { ... } } (paginated list responses also include meta)

Error response: { "status": "error", "message": "what went wrong" }

Monetary values: Whole numbers in Nigerian naira (NGN), with no decimals.

Listing statuses: pending_moderation, active, booked, rented, suspended.

User roles: tenant, landlord, admin (tenant and landlord permitted on public sign-up).

API Endpoints
Health Check
GET /

Bash
curl http://localhost:5000/

Returns RentDirect API is running.

Authentication & OTP (RD-4)
POST /v1/auth/send-otp
Generates a 6-digit OTP (10-minute expiry), enforces a 30-second resend cooldown per phone number, limits requests to 5 per 15 minutes (429 when exceeded), and logs the code in non-production environments.

Bash
curl -i -X POST http://localhost:5000/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone":"08012345678","purpose":"signup"}'

POST /v1/auth/verify-otp
Verifies the OTP (incrementing attempts and deleting the code after 5 failed tries), creates or updates a tenant or landlord user (isVerified: true), and returns a signed JWT token and user object. Rejects public admin role assignment (400).

Bash
curl -i -X POST http://localhost:5000/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"phone":"08012345678","code":"123456","name":"Tunde","role":"tenant"}'

Listings, Uploads, Viewings & Verifications
GET /v1/listings — List active listings with optional filters (neighbourhood_id, property_type, max_rent, max_total, has_prepaid_meter, has_water, has_security, page).

POST /v1/listings — Create a listing (title, property_type, neighbourhood_id, address_text, cost_items, optional amenities).

PATCH /v1/listings/:id/status — Update listing status (active, booked, rented, suspended; rented listings cannot be changed again).

POST /v1/uploads — Upload and resize listing images (served statically under /uploads).

POST /v1/landlords/verifications — Submit landlord verification files via multipart form data (gov_id and ownership_proof, PDF/JPEG/PNG up to 5 MB each).

Viewing endpoints under /v1 — Schedule and manage property viewings with automated 24-hour and 2-hour reminders.

- Team Scope & Contributions

| Person | Roles / Tasks |
|---|---|
| Godfrey (RD-4) | Role constants; User and Otp Mongoose models (with TTL expiry); send-otp and verify-otp flow; rate limiting; and `protect` / `restrictTo` JWT middleware |
| Emmanuel (RD-11) | Listing image upload and resizing (`multer` / `sharp`) and the `/v1/uploads` endpoint |
| Wale (RD-12) | Listing status transitions, listing detail/search behavior, and tenant status notifications |
| Uwakwe / Apollo (RD-21) | Notifications and `node-cron` scheduled viewing reminders (24h and 2h alerts) |
| Adole (Lead — RD-7, RD-20, RD-26) | Verification documents, viewings, messaging, and repository coordination |

Troubleshooting
MongooseServerSelectionError / Could not connect to any servers: Verify MONGO_URI in .env, ensure your local MongoDB service is running or your current IP address is allowlisted in MongoDB Atlas Network Access.

Port 5000 already in use: Set a different PORT value in .env and restart the server.

Module import errors on Linux/macOS: Keep relative ES Module import paths and filenames matching character-for-character (including capitalization and .js extensions).

429 Too Many Requests on send-otp: The rate limiter allows 5 requests per 15 minutes per client; wait for the window to reset or restart the dev server during local testing.