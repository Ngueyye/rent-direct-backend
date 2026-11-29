# RentDirect Backend

Backend API for RentDirect, a rental-listing service. The current implementation is a Node.js/Express API backed by MongoDB and Mongoose. It includes listing creation, active-listing search/filtering, listing status updates, and a landlord document-verification submission endpoint.

> **Project status:** This repository is under active development. Some controller, model, and route files are currently empty, and several planned areas (such as authentication and bookings) are not yet implemented. Use the routes and examples below as the behavior currently present in the codebase.

## Contents

- [Requirements](#requirements)
- [Get the code](#get-the-code)
- [Install and configure](#install-and-configure)
- [Run the API](#run-the-api)
- [API endpoints](#api-endpoints)
- [Data conventions](#data-conventions)
- [Project layout](#project-layout)
- [Team workflow](#team-workflow)
- [Troubleshooting](#troubleshooting)

## Requirements

- Git
- Node.js and npm (use a current Node.js LTS release)
- A MongoDB database: local MongoDB or a MongoDB Atlas cluster
- An API client such as `curl`, Postman, or Insomnia

## Get the code

```bash
git clone https://github.com/Ngueyye/rent-direct-backend.git
cd rent-direct-backend
```

To contribute from a fork, clone your fork URL instead and add the upstream repository as a remote:

```bash
git remote add upstream https://github.com/Ngueyye/rent-direct-backend.git
```

## Install and configure

1. Install the project dependencies from the lockfile:

   ```bash
   npm ci
   ```

   For local development, this installs the runtime packages and the `nodemon` development dependency.

2. Create a local environment file from the example:

   **macOS/Linux/Git Bash**
   ```bash
   cp .env.example .env
   ```

   **PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env` and set values for your environment:

   ```dotenv
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/rentdirect
   JWT_SECRET=replace-with-a-long-random-secret
   ```

   - `PORT` is optional; the server defaults to `5000`.
   - `MONGO_URI` is required. For Atlas, use the connection string provided by MongoDB and ensure your IP and database user are authorized.
   - `JWT_SECRET` is present in the example environment file, but JWT authentication is not currently wired into the implemented routes. Use a unique, securely generated value if/when authentication is enabled. Never commit `.env` or real credentials.

## Run the API

Start the development server with automatic restarts:

```bash
npm run dev
```

Start the server without `nodemon` (for example, in a production-like environment):

```bash
npm start
```

The server connects to MongoDB before listening. Successful startup should log messages similar to:

```text
MongoDB connected
Server running on port 5000
```

Check the root health response:

```bash
curl http://localhost:5000/
```

Expected response:

```text
RentDirect API is running
```

## API endpoints

The API currently enables CORS and parses JSON request bodies. Unless otherwise stated, send and expect JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Basic server response |
| `GET` | `/v1/listings` | Return active listings, optionally filtered and paginated |
| `POST` | `/v1/listings` | Create a listing (new listings default to `pending_moderation`) |
| `PATCH` | `/v1/listings/:id/status` | Change a listing status |
| `POST` | `/v1/landlords/verifications` | Submit landlord verification files as multipart form data |

### List and filter active listings

Only listings with status `active` are returned. Supported query parameters are `neighbourhood_id`, `property_type`, `max_rent`, `max_total`, `has_prepaid_meter`, `has_water`, `has_security`, and `page`. Results are paginated with 20 items per page.

```bash
curl "http://localhost:5000/v1/listings?neighbourhood_id=lekki&property_type=2_bed&max_rent=2500000&has_water=true&page=1"
```

The response contains a `meta` object (`page`, `per_page`, `total_results`) and a `data` array. Monetary amounts are in Nigerian naira (`NGN`).

### Create a listing

A listing requires `title` (10–120 characters), `property_type`, `neighbourhood_id`, `address_text`, and `cost_items`. `cost_items` must contain an `annual_rent` entry; each item has a supported `type` and a whole-number `amount_ngn`.

Supported property types: `self_contain`, `mini_flat`, `2_bed`, `3_bed`, `duplex`, `terrace`, `shared`.

Supported cost types: `annual_rent`, `service_charge`, `caution_fee`, `legal_fee`.

```bash
curl -X POST http://localhost:5000/v1/listings \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Bright two-bedroom apartment in Lekki",
    "property_type": "2_bed",
    "neighbourhood_id": "lekki-phase-1",
    "address_text": "Example Street, Lekki, Lagos",
    "cost_items": [
      { "type": "annual_rent", "amount_ngn": 2500000 },
      { "type": "service_charge", "amount_ngn": 200000 },
      { "type": "caution_fee", "amount_ngn": 250000 }
    ],
    "amenities": {
      "prepaid_meter": true,
      "water": true,
      "parking": false,
      "security": true
    }
  }'
```

A successful request returns HTTP `201`, with a `listing_id`, its initial status, computed `total_move_in_cost_ngn`, and creation time. The API does not currently enforce authentication or landlord ownership on this endpoint.

### Update listing status

Allowed status values are `active`, `booked`, `rented`, and `suspended`. The endpoint rejects `pending_moderation` as a requested update. A listing already marked `rented` cannot be changed through this endpoint.

```bash
curl -X PATCH http://localhost:5000/v1/listings/LISTING_ID/status \
  -H "Content-Type: application/json" \
  -d '{"status":"active"}'
```

Replace `LISTING_ID` with the MongoDB ObjectId returned when creating a listing.

### Submit landlord verification documents

Send multipart form data with both `gov_id` and `ownership_proof`. Each file must be a PDF, JPEG, or PNG, up to 5 MB; at most two files are accepted. Files are currently held in memory during the request and are **not persisted** by the current controller.

```bash
curl -X POST http://localhost:5000/v1/landlords/verifications \
  -F "gov_id=@./government-id.pdf" \
  -F "ownership_proof=@./proof-of-ownership.jpg"
```

## Data conventions

- Listing statuses: `pending_moderation`, `active`, `booked`, `rented`, `suspended`.
- Listing amenities default to `false` when omitted: `prepaid_meter`, `water`, `parking`, and `security`.
- Listing documents use Mongoose timestamps (`createdAt` and `updatedAt`).
- Validation errors for invalid listing input return HTTP `400`; server-side errors return HTTP `500`.

## Project layout

```text
src/
├── app.js                 # Express app, middleware, and mounted routes
├── server.js              # Environment loading, database connection, HTTP listener
├── config/db.js           # Mongoose connection
├── controllers/           # Request handlers
├── middleware/            # Upload and other middleware
├── models/                # Mongoose schemas/models
├── routes/                # Express route definitions
└── utils/                 # Shared utilities
```

## Team workflow

For a four-person team, keep changes small, reviewable, and owned:

1. Agree on an issue or task and identify the API contract before implementation.
2. Create a focused branch, for example `feat/listing-search` or `fix/db-connection`.
3. Keep route, controller, model, and documentation changes aligned; add or update tests as the test suite is introduced.
4. Open a pull request with a concise summary, test evidence, configuration changes, and any API compatibility impact.
5. Request at least one teammate review and resolve feedback before merging.
6. Never commit `.env`, credentials, personal data, or uploaded verification documents.

## Troubleshooting

- **MongoDB connection fails:** Confirm `MONGO_URI` is correct, the database is running/reachable, and (for Atlas) your network IP is allowlisted.
- **Port already in use:** Set a different `PORT` in `.env`, then restart the server.
- **Module not found for listing routes on Linux/macOS:** The app imports `./routes/listingRoutes.js`, while the tracked file is named `ListingRoutes.js` (capital `L`). Module paths are case-sensitive on many systems. Make the import and filename casing match before running in such an environment.
- **Verification upload rejected:** Check that both multipart field names are exactly `gov_id` and `ownership_proof`, that files use PDF/JPEG/PNG, and that each is no larger than 5 MB.

## License

The package currently declares the `ISC` license. See the repository's license metadata and files for the terms applicable to this project.
