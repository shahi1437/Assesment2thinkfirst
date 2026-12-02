const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const database = process.env.DB_NAME || 'food_rescue_db';
const port = Number(process.env.DB_PORT || 3306);
const appPort = Number(process.env.PORT || 5000);

if (!/^[A-Za-z0-9_]+$/.test(database)) {
  throw new Error('DB_NAME may contain only letters, numbers, and underscores.');
}
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.');
}
if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535) {
  throw new Error('PORT must be a valid TCP port.');
}

module.exports = {
  database,
  dbHost: process.env.DB_HOST || '127.0.0.1',
  dbPassword: process.env.DB_PASSWORD ?? '',
  dbPort: port,
  dbUser: process.env.DB_USER || 'root',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  port: appPort
};
