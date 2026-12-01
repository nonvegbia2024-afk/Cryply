import { connectDatabase } from "./database/client.js";
import { startBot } from "./bot/client.js";
import { startApiServer } from "./api/server.js";
import { validateAlchemyConnection } from "./blockchain/alchemy.js";
import { startDepositPoller } from "./core/deposit.service.js";
import { logger } from "./utils/logger.js";
import { logError } from "./utils/log-channel.js";

async function main(): Promise<void> {
  logger.info("Starting Cryply...");

  await connectDatabase();
  logger.info("Database connected");

  await validateAlchemyConnection();

  await startApiServer();

  startDepositPoller();

  await startBot();

  logger.info("Cryply is fully operational");
}

main().catch((err) => {
  logger.fatal({ err }, "Failed to start Cryply");
  logError("Failed to start Cryply", err);
  // Give the log channel a moment to flush before exiting.
  setTimeout(() => process.exit(1), 1_500);
});

process.on("SIGINT", () => {
  logger.info("Shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.info("Shutting down...");
  process.exit(0);
});
