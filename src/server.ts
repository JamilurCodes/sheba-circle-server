import "dotenv/config";
import app from "./app.js";
import { closeDatabaseConnection, connectToDatabase } from "./config/database.js";

const port = Number(process.env.PORT || 8000);

async function startServer(): Promise<void> {
  try {
    await connectToDatabase();

    const server = app.listen(port, () => {
      console.log(`ShebaCircle API listening on http://localhost:${port}`);
    });

    const shutdown = (signal: string) => {
      console.log(`${signal} received. Closing server...`);
      server.close(() => {
        void closeDatabaseConnection().finally(() => process.exit(0));
      });
    };

    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Unable to start ShebaCircle API:", error);
    await closeDatabaseConnection();
    process.exit(1);
  }
}

void startServer();
