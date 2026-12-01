import fs from "node:fs";
import path from "node:path";
import { logger } from "../utils/logger.js";

const LEGACY_DB_NAME = "hodlr.db";
const CURRENT_DB_NAME = "cryply.db";

export interface DatabaseMigrationResult {
  /** A legacy hodlr.db file was copied to cryply.db. */
  migrated: boolean;
  /** DATABASE_URL was rewritten because it still pointed at the old file. */
  urlChanged: boolean;
  from?: string;
  to?: string;
}

interface ParsedSqliteUrl {
  /** Path exactly as written in the URL (may be relative to the Prisma schema). */
  filePath: string;
  /** `?connection_limit=1` and friends, kept when rewriting the URL. */
  query: string;
  prefix: string;
}

function parseSqliteUrl(url: string): ParsedSqliteUrl | null {
  if (!url.startsWith("file:")) return null;
  const rest = url.slice("file:".length);
  if (rest.startsWith("//")) return null; // file:// URLs are not SQLite paths
  const queryIndex = rest.indexOf("?");
  const filePath = queryIndex === -1 ? rest : rest.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : rest.slice(queryIndex);
  if (!filePath) return null;
  return { filePath, query, prefix: "file:" };
}

/**
 * Prisma resolves relative SQLite paths against the schema directory
 * (`prisma/`), while plain Node code resolves them against the CWD. Check both
 * so the migration works for Docker (absolute `/app/data/...`) and for local
 * `file:./cryply.db` setups.
 */
function candidatePaths(filePath: string): string[] {
  if (path.isAbsolute(filePath)) return [filePath];
  const fromCwd = path.resolve(process.cwd(), filePath);
  const fromSchemaDir = path.resolve(process.cwd(), "prisma", filePath);
  return fromCwd === fromSchemaDir ? [fromCwd] : [fromSchemaDir, fromCwd];
}

function copyIfMissing(from: string, to: string): boolean {
  if (!fs.existsSync(from) || fs.existsSync(to)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  // Copy SQLite sidecar files too, otherwise committed WAL pages are lost.
  for (const suffix of ["-wal", "-shm", "-journal"]) {
    if (fs.existsSync(`${from}${suffix}`)) {
      fs.copyFileSync(`${from}${suffix}`, `${to}${suffix}`);
    }
  }
  logger.warn(
    { from, to },
    "Migrated legacy hodlr.db to cryply.db — the old file is left in place as a backup and can be deleted",
  );
  return true;
}

/**
 * Makes sure the bot never silently creates a fresh empty database next to an
 * existing legacy one. Runs before `new PrismaClient()` so Prisma picks up the
 * rewritten URL.
 */
export function prepareDatabaseUrl(
  url: string | undefined = process.env.DATABASE_URL,
): DatabaseMigrationResult {
  if (!url) return { migrated: false, urlChanged: false };

  const parsed = parseSqliteUrl(url);
  if (!parsed) return { migrated: false, urlChanged: false };

  const name = path.basename(parsed.filePath);
  const dir = path.dirname(parsed.filePath);
  const candidates = candidatePaths(parsed.filePath);

  let targetPath = candidates[0];
  let urlChanged = false;

  // The URL itself still points at the pre-rebrand filename: rewrite it while
  // keeping the exact path style ("./cryply.db" stays relative).
  if (name.toLowerCase() === LEGACY_DB_NAME) {
    targetPath =
      dir === "." || dir === ""
        ? `./${CURRENT_DB_NAME}`
        : path.join(dir, CURRENT_DB_NAME);
    urlChanged = true;
  } else if (name.toLowerCase() !== CURRENT_DB_NAME) {
    // Custom filename chosen by the operator — leave it alone.
    return { migrated: false, urlChanged: false };
  }

  const targetCandidates = candidatePaths(targetPath);
  let migrated = false;
  let legacyPath: string | undefined;
  let migratedTo: string | undefined;

  // Copy next to every legacy file that exists, so it does not matter whether
  // Prisma resolves the relative path against the CWD or the schema directory.
  for (const target of targetCandidates) {
    const legacy = path.join(path.dirname(target), LEGACY_DB_NAME);
    if (!fs.existsSync(legacy)) continue;
    legacyPath ??= legacy;
    if (copyIfMissing(legacy, target)) {
      migrated = true;
      migratedTo = target;
    }
  }

  // Docker mounts (absolute paths such as /app/data/cryply.db) need the dir.
  // Relative URLs are left alone: Prisma resolves them itself.
  if (path.isAbsolute(targetPath)) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  if (urlChanged) {
    const rewritten = `${parsed.prefix}${targetPath}${parsed.query}`;
    process.env.DATABASE_URL = rewritten;
    logger.warn(
      { from: url, to: rewritten },
      "DATABASE_URL pointed at hodlr.db — rewritten to cryply.db",
    );
    return { migrated, urlChanged, from: url, to: rewritten };
  }

  return {
    migrated,
    urlChanged: false,
    from: migrated ? legacyPath : undefined,
    to: migratedTo,
  };
}
