import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

async function runMigration() {
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    console.error('❌ DATABASE_URL environment variable is missing.');
    process.exit(1);
  }

  const client = new Client({
    connectionString: dbUrl,
  });

  try {
    await client.connect();
    console.log('🐘 Connected to PostgreSQL.');

    // Path to your schema.sql file
    const sqlFilePath = join(__dirname, 'schema.sql');

    console.log(`📖 Reading schema file: ${sqlFilePath}`);
    const sql = await readFile(sqlFilePath, 'utf8');

    console.log('🚀 Running schema creation...');
    await client.query(sql);

    console.log('✅ Schema created successfully.');
  } catch (err) {
    console.error('❌ Schema creation failed:');
    console.error(err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigration();
