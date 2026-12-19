# AGENTS.md

ShebaCircle API: TypeScript + Express 5 + MongoDB driver backend (this folder is the server half of a two-repo assignment; the Next.js client lives elsewhere).

## Commands

- `npm run dev` — `tsx watch src/server.ts` on `PORT` (default 8000)
- `npm run typecheck` — only verification available (no test, lint, or formatter scripts exist)
- `npm run build` → `dist/`, then `npm start` (`node dist/server.js`)

## Quirks that bite

- ESM with `moduleResolution: NodeNext`: all relative imports in `src/` must end in `.js` (e.g. `./app.js`) even though the files are `.ts`. Copy this style.
- `dotenv/config` is imported only in `src/server.ts`. `src/app.ts` reads `CORS_ORIGINS` at module load; `verifyToken.ts` lazily reads `BETTER_AUTH_URL`/`JWT_ISSUER`/`JWT_AUDIENCE` on first protected request. Running `app.ts` without `.env` fails differently than you expect.
- Required env (see `.env.example`): `MONGODB_URI`, `MONGODB_DB_NAME`, `BETTER_AUTH_URL`. `JWT_ISSUER`/`JWT_AUDIENCE` default to `BETTER_AUTH_URL`.
- Express 5 forwards rejected async handlers to `errorHandler` automatically. Throw `ApiError(status, msg)` from services/middleware; never send error responses directly in services.
- `validateBody` replaces `req.body` with the parsed zod output (it contains transformed `Date` objects). Schemas are `.strict()`, so unknown client fields are rejected with 400.

## Architecture

- Entry: `src/server.ts` connects DB, starts app, handles SIGINT/SIGTERM. `src/app.ts` mounts `/health`, `/api` event routes, `/api` participant routes, then 404 + error handlers.
- Raw `mongodb` driver, no Mongoose/ODM. `src/config/database.ts` is a singleton; it creates all indexes (`eventDate`, `createdById+eventDate`, unique `eventId+userId` on `eventParticipants`, `userId+eventDate`) at startup — no migration system, add index changes there.
- DB is shared with the Next.js app, which owns Better Auth collections. This API owns only `events` and `eventParticipants`. Never assume Better Auth session/cookie auth here: `src/middleware/verifyToken.ts` verifies Bearer JWTs with `jose` against `${BETTER_AUTH_URL}/api/auth/jwks`, putting `{ id, email, name }` on `req.authUser` (typed in `src/types/express.d.ts`).
- Modules follow `*.routes.ts` → `*.controller.ts` → `*.service.ts` → `*.types.ts`; zod schemas in `event.validation.ts`. Features are Event (`src/modules/events`) and Participant (`src/modules/participants`).

## Conventions and invariants

- Creator identity (`createdById/Email/Name`) always comes from `req.authUser`, never request body; PATCH/DELETE require `existing.createdById === user.id` (403 otherwise).
- Event IDs are Mongo ObjectId hex strings; invalid IDs must yield 400 via the local `parseEventId` helper.
- `EVENT_TYPES` in `src/modules/events/event.types.ts` is the source of truth for allowed `eventType` values and must stay in sync with the client.
- Validation rules: title 5–120, description 20–3000, location 3–180, `imageUrl` valid http(s) URL, `eventDate` strictly future (on both create and update).
- Lists only show future events (`eventDate > now`). `/api/events/upcoming` caps at 6; `/api/events` defaults `limit=12`, max 50, supports `page`, `search`, `eventType`.
- Joining stores a denormalized snapshot (event + user fields) in `eventParticipants`; duplicate joins are prevented by the unique index and mapped from Mongo error 11000 to 409. Deleting an event does not delete participant snapshots.
- API responses use `{ success: boolean, ... }` with `data`/`message`; keep that envelope.

`README.md` documents the route table and request body shape; treat code as authoritative if they drift.
