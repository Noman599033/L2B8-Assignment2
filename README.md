# EventHive API

A modular backend REST API for managing community events, ticket reservations with seat-count inventory, and role-based event organization (`organizer` and `attendee`).

## Live Deployment & Links

- **Live API URL:** https://l2b8-assignment-2.vercel.app
- **GitHub Repository:** https://github.com/Noman599033/L2B8-Assignment2
- **Interview Video:** https://drive.google.com/drive/folders/15ITMhjxYUqeEWEyVNMpIRGiQ6yPpaNnH?usp=sharing

---

## Tech Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Framework:** Express 5 (`express`)
- **Database:** PostgreSQL (NeonDB) using native `pg` (`Pool`) with parameterized raw SQL queries
- **Authentication:** JWT (`jsonwebtoken`) & Password Hashing (`bcryptjs`)
- **Build Tool:** `tsup` (dev runner: `tsx`)

---

## Project Structure

```text
src/
├── config/
│   ├── db.ts                  # PostgreSQL Pool & table initialization
│   └── env.ts                 # Environment variable configuration
├── middleware/
│   ├── auth.middleware.ts     # JWT verification & role-based access control
│   ├── error.middleware.ts    # Global error handler
│   └── index.d.ts             # Express Request type augmentation
├── modules/
│   ├── auth/                  # Signup & login (route, controller, service, interface)
│   ├── event/                 # Event CRUD & search (route, controller, service, interface)
│   └── booking/               # Ticket booking & cancellation (route, controller, service, interface)
├── utils/
│   └── sendResponse.ts        # Standardized JSON response helper
├── app.ts                     # Express app, middleware & route mounting
└── server.ts                  # Server startup & DB initialization
```

---

## Local Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/Noman599033/L2B8-Assignment2.git
   cd L2B8-Assignment2
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```

   `.env.example`:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://username:password@host/database?sslmode=require
   JWT_SECRET=your_jwt_secret_key
   JWT_EXPIRES_IN=7d
   ```

4. **Run the server**
   - Development (watch mode):
     ```bash
     npm run dev
     ```
   - Production build & start:
     ```bash
     npm run build
     npm start
     ```

---

## API Endpoint Documentation

**Base URL:** `https://l2b8-assignment-2.vercel.app` (or `http://localhost:5000` locally)

### Health Check
- **GET `/`** — Public  
  Returns `200 OK`:
  ```json
  {
    "success": true,
    "message": "EventHive API is running!!!"
  }
  ```

---

### Auth Module (`/api/v1/auth`)

#### 1. Register User
- **Endpoint:** `POST /api/v1/auth/signup`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "password": "securePassword123",
    "role": "organizer"
  }
  ```
  *(Allowed roles: `"organizer"` or `"attendee"`, defaults to `"attendee"` if omitted.)*
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer",
      "created_at": "2026-11-15T10:00:00.000Z"
    }
  }
  ```

#### 2. Login User
- **Endpoint:** `POST /api/v1/auth/login`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "sarah@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "user": {
        "id": 1,
        "name": "Sarah Connor",
        "email": "sarah@eventhive.com",
        "role": "organizer"
      }
    }
  }
  ```

---

### Events Module (`/api/v1/events`)

#### 3. Create Event
- **Endpoint:** `POST /api/v1/events`
- **Access:** Protected (`organizer` role only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "price": 1500.00
  }
  ```
- **Response (`201 Created`):** Returns the created event with `available_seats` initialized to `total_seats` and `organizer_id` extracted from the JWT token.

#### 4. Get All Events
- **Endpoint:** `GET /api/v1/events` (optional query: `?search=TypeScript`)
- **Access:** Public
- **Query Params:** `search` — case-insensitive partial match (`ILIKE`) on `title` or `description`. Ordered by `created_at` descending.
- **Response (`200 OK`):** Returns an array of events (`"data": []` if none).

#### 5. Get Single Event by ID
- **Endpoint:** `GET /api/v1/events/:id`
- **Access:** Public
- **Response (`200 OK`):** Returns event details including a nested `organizer` object (`id`, `name`, `email`).

#### 6. Update Event
- **Endpoint:** `PATCH /api/v1/events/:id`
- **Access:** Protected (`organizer` who owns the event)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:** Any updatable fields (`title`, `description`, `category`, `date`, `location`, `total_seats`, `price`). Adjusting `total_seats` recalculates `available_seats` based on confirmed tickets already sold and rejects reductions below sold seats (`400 Bad Request`).
- **Response (`200 OK`):** Returns the updated event.

#### 7. Delete Event
- **Endpoint:** `DELETE /api/v1/events/:id`
- **Access:** Protected (`organizer` who owns the event)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Business Rule:** Blocked (`400 Bad Request`) if the event has any active `confirmed` bookings.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event deleted successfully",
    "data": null
  }
  ```

---

### Bookings Module (`/api/v1/bookings`)

#### 8. Create Booking
- **Endpoint:** `POST /api/v1/bookings`
- **Access:** Protected (any authenticated user; organizers cannot book their own event)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "event_id": 1,
    "tickets_booked": 2
  }
  ```
- **Business Rules:** Checks event existence (`404`), prevents booking past events (`400`), prevents organizer from booking own event (`403`), checks `available_seats >= tickets_booked` (`400`), deducts `available_seats`, and calculates `total_price = price * tickets_booked`.
- **Response (`201 Created`):** Returns the created booking with `"status": "confirmed"`.

#### 9. Get User Bookings
- **Endpoint:** `GET /api/v1/bookings`
- **Access:** Protected (returns only the authenticated user's bookings, newest first)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Response (`200 OK`):** Returns bookings with nested `event` details (`id`, `title`, `date`, `location`).

#### 10. Cancel Booking
- **Endpoint:** `PATCH /api/v1/bookings/:id/cancel`
- **Access:** Protected (booking owner only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Business Rules:** Returns `404` if not found, `403` if owned by another user, `409` if already `cancelled`, `400` if the event date has already passed. Otherwise sets status to `cancelled` and restores `tickets_booked` back to the event's `available_seats`.
- **Response (`200 OK`):** Returns the updated booking with `"status": "cancelled"`.

---

## Response Format

- **Success:**
  ```json
  {
    "success": true,
    "message": "Operation description",
    "data": {}
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "message": "Error description"
  }
  ```
