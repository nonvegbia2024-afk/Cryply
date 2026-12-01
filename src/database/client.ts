import { PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { prepareDatabaseUrl } from "./migrate.js";

// Prisma reads DATABASE_URL from the environment, so both the config fallback
// and the hodlr.db -> cryply.db rename have to be applied before the client is
// constructed. Without the fallback a missing .env leaves Prisma with no URL.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = config.database.url;
}
prepareDatabaseUrl(process.env.DATABASE_URL);

export const prisma = new PrismaClient();

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  // Fix rows written by pre-rename / pre-lowercase builds before anything reads
  // them. Imported lazily to keep the client module free of import cycles.
  const { repairLegacyData } = await import("./repair.js");
  await repairLegacyData();
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
