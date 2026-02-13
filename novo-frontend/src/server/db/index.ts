import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import * as schema from "./schema";

const DB_PATH = join(process.cwd(), "data", "leia.db");

mkdirSync(join(process.cwd(), "data"), { recursive: true });

const client = createClient({
	url: `file:${DB_PATH}`,
});

await client.execute("PRAGMA journal_mode = WAL;");

export const db = drizzle(client, { schema });
