import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { migrationTarget } from "../src/server/content-api/migration-target.ts";

let pool;
try {
  const connectionString = migrationTarget(process.env);
  pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5000,
    statement_timeout: 30000,
  });
  const result = await pool.query("select current_database() as name");
  if (result.rows[0]?.name !== "em_carpentry")
    throw new Error("Unexpected database.");
  await migrate(drizzle(pool), {
    migrationsFolder: "db/migrations",
    migrationsSchema: "cms_migrations",
  });
  console.log("Content API schema migration completed.");
} catch {
  console.error(
    "Content API migration failed. Check the explicitly selected direct content database; private connection details were withheld.",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
