# Sheba Circle API

The Sheba Circle API is the Express and MongoDB backend for a community-service event platform. It manages events, creator ownership, event participation, JWT-protected operations, and joined-event listings while Better Auth in the Next.js client owns user authentication and sessions.

## Technology stack

- Node.js 20+
- TypeScript
- Express 5
- MongoDB
- Zod request validation
- `jose` JWT verification
- Better Auth JWT/JWKS integration
- Helmet and CORS

## Repository setup

This is a standalone server repository. It contains the complete API at its repository root; there is no nested `server/` directory.

```bash
git clone https://github.com/JamilurCodes/sheba-circle-server.git
cd sheba-circle-server
npm install
cp .env.example .env
npm run dev
```

The API listens on `http://localhost:8000` by default. Verify the server with:

```text
GET http://localhost:8000/health
```

## MongoDB configuration

Set `MONGODB_URI` to a MongoDB Atlas or compatible MongoDB connection string and set `MONGODB_DB_NAME` to `shebacircle`, shared with the Next.js client.

The local and example configuration uses:

```text
MONGODB_DB_NAME=shebacircle
```

Database ownership is split by collection:

- Better Auth owns authentication collections such as `user`, `session`, `account`, and `jwks`.
- This API owns `events` and `eventParticipants`.
- Events are indexed by date and creator.
- `{ eventId, userId }` is a unique index in `eventParticipants`, preventing duplicate joins.

The server creates its indexes at startup and requires a MongoDB deployment that supports transactions if transactional lifecycle operations are used.

## Environment variables

Copy `.env.example` to `.env`. Do not commit real credentials or secret values.

| Variable | Required | Description |
|---|---:|---|
| `PORT` | No | API listen port. Hosting platforms usually provide this automatically. Example: `8000`. |
| `NODE_ENV` | Yes | Use `development` locally and `production` in deployed environments. |
| `MONGODB_URI` | Yes | MongoDB connection string shared with the client. |
| `MONGODB_DB_NAME` | Yes | Shared MongoDB database name; use `shebacircle` in the client and server. |
| `BETTER_AUTH_URL` | Yes | Exact public origin of the Next.js client, not an `/api/auth` URL. |
| `JWT_ISSUER` | Yes in production | JWT issuer; normally exactly matches `BETTER_AUTH_URL`. |
| `JWT_AUDIENCE` | Yes in production | JWT audience; normally exactly matches `BETTER_AUTH_URL`. |
| `CORS_ORIGINS` | Yes outside development | Comma-separated explicit frontend origins. Unset development defaults to `http://localhost:3000`; wildcard origins are rejected. |

Example local values:

```text
PORT=8000
NODE_ENV=development
BETTER_AUTH_URL=http://localhost:3000
JWT_ISSUER=http://localhost:3000
JWT_AUDIENCE=http://localhost:3000
CORS_ORIGINS=http://localhost:3000
MONGODB_DB_NAME=shebacircle
```

The database connection requires `MONGODB_URI` and `MONGODB_DB_NAME`. The issuer and audience default to `BETTER_AUTH_URL` in code, but production deployments should set and verify all three explicitly.

## Authentication and JWT flow

1. The user signs in or registers through the Next.js Better Auth endpoint.
2. The Better Auth JWT plugin is enabled in the client and exposes signing keys at `/api/auth/jwks`.
3. The client requests a short-lived token with `authClient.token()`.
4. Protected browser requests send the token as:

```http
Authorization: Bearer <jwt>
```

5. The API verifies the JWT signature through the configured Better Auth JWKS endpoint, issuer, and audience.
6. Verified token claims supply `sub`, `email`, and `name` to `req.authUser`.

The API does not accept session cookies or Google ID tokens in place of a Better Auth JWT. Creator identity is assigned server-side from the verified JWT and cannot be supplied by the request body.

## API endpoints

All routes are served under `/api`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/events/upcoming` | Public | Returns the six nearest upcoming events for the homepage. |
| `GET` | `/api/events` | Public | Returns paginated upcoming events. Supports `page`, `limit`, `search`, and `eventType`. |
| `GET` | `/api/events/:id` | Public | Returns event details and `participantCount`. A valid optional bearer JWT also returns `isJoined`. |
| `POST` | `/api/events` | JWT | Creates an event. Creator metadata is read from the verified token. |
| `GET` | `/api/me/events` | JWT | Returns events created by the signed-in user. |
| `PATCH` | `/api/events/:id` | JWT + owner | Updates an event created by the signed-in user. |
| `DELETE` | `/api/events/:id` | JWT + owner | Deletes an event created by the signed-in user and removes participant records for that event. |
| `POST` | `/api/events/:eventId/join` | JWT | Adds the signed-in user as a participant. Past events and duplicate joins are rejected. |
| `GET` | `/api/me/joined-events` | JWT | Returns the signed-in user's joined events sorted by event date. |

## Event validation

`POST /api/events` accepts only these fields:

```json
{
  "title": "Community tree plantation",
  "description": "Join volunteers to plant trees around the local school.",
  "eventType": "Plantation",
  "imageUrl": "https://example.com/plantation.jpg",
  "location": "Sylhet, Bangladesh",
  "eventDate": "2027-01-15T09:00:00.000Z"
}
```

Validation rules:

- `title`: 5–120 characters.
- `description`: 20–3000 characters.
- `eventType`: `Cleanup`, `Plantation`, `Donation`, `Clothes Distribution`, `Food Distribution`, `Awareness`, or `Other`.
- `imageUrl`: HTTP or HTTPS URL.
- `location`: 3–180 characters.
- `eventDate`: valid date strictly in the future.

Request bodies use a strict schema. Creator fields, timestamps, and `_id` must not be supplied by the client. `PATCH /api/events/:id` accepts one or more editable fields and also rejects updates that contain only creator metadata or an empty body.

## Live API

- **Base URL:** https://sheba-circle-server.vercel.app
- **Health check:** https://sheba-circle-server.vercel.app/health

The API is deployed on Vercel as a Node.js serverless function through `api/index.js` and `vercel.json`. The production environment uses the deployed frontend origin `https://sheba-circle-client.vercel.app` for `BETTER_AUTH_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`, and `CORS_ORIGINS`, and connects to the shared `shebacircle` MongoDB database.

## Production deployment

This API can also be hosted as a long-running Node service. For a Node 20 hosting platform such as Render:

- **Repository:** this standalone `sheba-circle-server` repository
- **Root directory:** `.` or leave blank
- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Health check path:** `/health`
- **Node version:** 20 or newer

Do not set the root directory to `server` because this repository is already the server project. Configure `NODE_ENV=production`, MongoDB variables, Better Auth/JWT variables, and exact allowed frontend origins in the hosting dashboard.

For CORS, use the exact deployed frontend origin(s), without a path. A comma-separated `CORS_ORIGINS` value is supported. JWT issuer and audience must match the Better Auth issuer/audience used by the deployed Next.js client.

## Local development and checks

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm start
```

There is currently no `lint` script in `package.json`. The available TypeScript verification commands are `npm run typecheck` and `npm run build`.

## Security notes

- Protected routes require a valid bearer JWT.
- Update and delete operations verify the event owner against the JWT user ID.
- Public event details ignore invalid optional tokens and remain accessible anonymously.
- Session cookies are not used for Express authorization.
- Password hashes and Better Auth session tokens are not returned by this API.
- The central error handler returns safe public messages and does not expose JWT contents or cryptographic details.
