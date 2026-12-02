const app = require('./app');
const pool = require('./db');
const { expireOverduePosts } = require('./foodPostModel');
const { startExpiryScheduler } = require('./expiryScheduler');
const config = require('./config');

async function start() {
  await pool.query('SELECT 1');
  await expireOverduePosts();

  const server = app.listen(config.port, () => {
    console.log(`Restaurant food API listening on port ${config.port}.`);
  });
  const stopExpiryScheduler = startExpiryScheduler();

  async function shutdown() {
    stopExpiryScheduler();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Unable to start the API:', error.message);
  process.exitCode = 1;
});
