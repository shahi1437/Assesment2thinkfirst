const express = require('express');
const cors = require('cors');
const pool = require('./db');
const config = require('./config');
const foodPostRoutes = require('./foodPostRoutes');

const app = express();

app.use(cors({ origin: config.frontendUrl }));
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', async (_request, response, next) => {
  try {
    await pool.query('SELECT 1');
    response.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    next(error);
  }
});
app.use('/api/food-posts', foodPostRoutes);

app.use((error, _request, response, _next) => {
  const statusCode = error.statusCode || (error.type === 'entity.parse.failed' ? 400 : 500);
  if (statusCode >= 500) {
    console.error(error);
  }
  response.status(statusCode).json({
    error: statusCode >= 500 ? 'An unexpected server error occurred.' : error.message
  });
});

module.exports = app;
