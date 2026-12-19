# ShebaCircle API (Assignment 08)

TypeScript + Express + MongoDB API for the ShebaCircle community-service events platform.

## Requirements

- Node.js 20 or newer
- MongoDB Atlas connection string
- A Next.js client application configured with Better Auth, the MongoDB adapter, Google OAuth and the Better Auth JWT plugin

## Setup

1. Open this `server` folder in a terminal.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env` and fill in your MongoDB Atlas URI and environment values.
4. Ensure `BETTER_AUTH_URL`, `JWT_ISSUER` and `JWT_AUDIENCE` match the base URL used by Better Auth. For local development, all three are `http://localhost:3000`.
5. Start the API: `npm run dev`.
6. Check `http://localhost:8000/health`.
7. For production, run `npm run build` and then `npm start`.

The Express API and Next.js Better Auth application must use the same MongoDB database name. They use separate MongoDB clients but share the database. Better Auth owns its own collections; this API owns `events` and `eventParticipants`.

## Authentication flow

1. The user signs in through Better Auth in the Next.js app.
2. The Next.js client requests a JWT using `authClient.token()` (the `jwtClient()` plugin must be configured).
3. The client sends `Authorization: Bearer <jwt>` when calling protected Express endpoints.
4. Express verifies the JWT signature against `${BETTER_AUTH_URL}/api/auth/jwks`, and validates issuer and audience.

Never send a Better Auth session cookie or Google ID token as a substitute for the JWT returned by the Better Auth JWT plugin.

## API routes

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/events/upcoming` | Public | Six nearest upcoming events for the home page |
| GET | `/api/events` | Public | Upcoming events; supports `page`, `limit`, `search`, `eventType` |
| GET | `/api/events/:id` | Public | Event details with `participantCount` and `isJoined` |
| POST | `/api/events` | JWT | Create an event; creator identity comes from the verified token |
| GET | `/api/me/events` | JWT | Events created by the current user |
| PATCH | `/api/events/:id` | JWT + owner | Update an event created by the current user |
| DELETE | `/api/events/:id` | JWT + owner | Delete an event created by the current user |
| POST | `/api/events/:eventId/join` | JWT | Join an upcoming event; duplicate joins are rejected |
| GET | `/api/me/joined-events` | JWT | Events joined by the current user, sorted by event date |

### Event body

`POST /api/events` accepts:

```json
{
  "title": "Community tree plantation",
  "description": "Join our volunteers to plant trees around the local school.",
  "eventType": "Plantation",
  "imageUrl": "https://example.com/plantation.jpg",
  "location": "Sylhet, Bangladesh",
  "eventDate": "2027-01-15T09:00:00.000Z"
}
```

The server automatically stores `createdById`, `createdByEmail`, `createdByName`, `createdAt` and `updatedAt` from trusted server-side values. Do not accept creator identity from the browser request body.

`PATCH /api/events/:id` accepts one or more editable event fields. `createdById` and creator email cannot be changed by the client.

`GET /api/events/:id` is public and always returns `participantCount`. If the request includes a valid `Authorization: Bearer <jwt>` header, the response also includes `isJoined: true/false` for that user. An invalid or expired token on this public endpoint is ignored and the request is served anonymously.

## Production deployment

Deploy the Express API to Render (or any Node 20 host) with:

- **Root directory:** `server`
- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Health check path:** `/health`

Set these environment variables on the host:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | MongoDB Atlas connection string shared with the client |
| `MONGODB_DB_NAME` | `sheba-circle` (same as the client) |
| `BETTER_AUTH_URL` | Public URL of the deployed Next.js client |
| `JWT_ISSUER` | Same as `BETTER_AUTH_URL` |
| `JWT_AUDIENCE` | Same as `BETTER_AUTH_URL` |
| `CORS_ORIGINS` | Public URL of the deployed Next.js client (comma-separated if more than one) |

`PORT` is provided by the host automatically. The client must enable the Better Auth `jwt()` server plugin and `jwtClient()` client plugin, and send `Authorization: Bearer <token>` from `authClient.token()` on protected requests.

## Notes

- Event details and the event lists are public, as required by the assignment.
- Creating, joining, viewing personal lists, updating and deleting require a valid JWT.
- The event date must be in the future when creating or updating an event.
- A unique MongoDB compound index on `{ eventId, userId }` prevents duplicate participation even if two join requests arrive at nearly the same time.
- The server stores a snapshot of event and user details in `eventParticipants`, along with the event and user IDs.
- Malformed JSON bodies return `400` and oversized bodies return `413` through the central error handler.
- This API implements the backend. The Next.js UI handles its own forms, route guards, toasts, loading skeletons, theme toggle and responsive layouts.
