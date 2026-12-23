import app from "../dist/app.js";
import { connectToDatabase } from "../dist/config/database.js";

let databaseReady = null;

async function ensureDatabase() {
  if (!databaseReady) {
    databaseReady = connectToDatabase().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  await databaseReady;
}

export default async function handler(req, res) {
  await ensureDatabase();
  return app(req, res);
}
