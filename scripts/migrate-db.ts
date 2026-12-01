import { prepareDatabaseUrl } from "../src/database/migrate.js";

const result = prepareDatabaseUrl();

if (!result.migrated && !result.urlChanged) {
  console.log(
    "No database rename needed — DATABASE_URL already uses cryply.db",
  );
} else {
  console.log(JSON.stringify(result, null, 2));
}
