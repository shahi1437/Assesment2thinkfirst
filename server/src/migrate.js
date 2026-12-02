const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const config = require('./config');

async function migrate() {
  const connection = await mysql.createConnection({
    host: config.dbHost,
    port: config.dbPort,
    user: config.dbUser,
    password: config.dbPassword,
    timezone: 'Z'
  });
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.database}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.changeUser({ database: config.database });

    const migrationPath = path.resolve(__dirname, '../migrations/001_initial_schema.sql');
    const migration = await fs.readFile(migrationPath, 'utf8');
    for (const statement of migration.split(';').map((part) => part.trim()).filter(Boolean)) {
      await connection.query(statement);
    }
  } finally {
    await connection.end();
  }

  console.log(`Database migration completed for ${config.database}.`);
}

migrate()
  .catch((error) => {
    console.error('Database migration failed:', error.message);
    process.exitCode = 1;
  });
