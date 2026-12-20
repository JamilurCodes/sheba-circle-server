import dns from "node:dns";
import { MongoClient, type ClientSession, type Db } from "mongodb";

let client: MongoClient | null = null;
let database: Db | null = null;

export async function connectToDatabase(): Promise<Db> {
  if (database) return database;

  dns.setServers(["8.8.8.8", "8.8.4.4"]);

  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DB_NAME;

  if (!uri) throw new Error("MONGODB_URI is missing from the server environment.");
  if (!databaseName) throw new Error("MONGODB_DB_NAME is missing from the server environment.");

  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10_000,
  });

  await client.connect();
  database = client.db(databaseName);
  // Indexes support upcoming-event sorting and safe, one-time event joining.
  await Promise.all([
    database.collection("events").createIndex({ eventDate: 1 }),
    database.collection("events").createIndex({ createdById: 1, eventDate: 1 }),
    database.collection("eventParticipants").createIndex(
      { eventId: 1, userId: 1 },
      { unique: true, name: "unique_event_participant" },
    ),
    database.collection("eventParticipants").createIndex({ userId: 1, eventDate: 1 }),
  ]);

  console.log(`Connected to MongoDB database: ${databaseName}`);
  return database;
}

export function getDatabase(): Db {
  if (!database) {
    throw new Error("Database is not connected. Call connectToDatabase() before using the API.");
  }
  return database;
}

export async function withTransaction<T>(
  operation: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = getDatabase().client.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } finally {
    await session.endSession();
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    database = null;
    console.log("MongoDB connection closed.");
  }
}
