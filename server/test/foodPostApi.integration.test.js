const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const app = require('../src/app');
const pool = require('../src/db');
const { startExpiryScheduler } = require('../src/expiryScheduler');
const { expireOverduePosts } = require('../src/foodPostModel');

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function requestJson(url, method = 'GET', body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  return { response, payload: await response.json() };
}

function futureIso(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

test('MySQL-backed food post API supports creation, status, persistence, and expiry', async (t) => {
  await pool.query('SELECT 1');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;
  const unique = randomUUID();
  const restaurantName = `QA ${unique}`;
  const restaurantAddress = `Test kitchen ${unique}`;
  const createdIds = [];
  let stopExpiryScheduler;

  t.after(async () => {
    if (stopExpiryScheduler) {
      stopExpiryScheduler();
    }
    if (createdIds.length) {
      const placeholders = createdIds.map(() => '?').join(', ');
      await pool.query(`DELETE FROM food_posts WHERE id IN (${placeholders})`, createdIds);
    }
    await pool.query(
      `DELETE FROM restaurants
       WHERE restaurant_name = ? AND address = ?
         AND NOT EXISTS (
           SELECT 1 FROM food_posts WHERE food_posts.restaurant_id = restaurants.id
         )`,
      [restaurantName, restaurantAddress]
    );
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await pool.end();
  });

  const health = await requestJson(`${baseUrl}/health`);
  assert.equal(health.response.status, 200);
  assert.equal(health.payload.database, 'connected');

  const postBody = {
    restaurantName,
    address: restaurantAddress,
    contact: 'qa@example.test',
    foodName: 'Test vegetable soup',
    description: 'Integration test food; safe to remove after verification.',
    quantity: 3,
    quantityUnit: 'servings',
    pickupDeadline: futureIso(90),
    freshnessDeadline: futureIso(120),
    pickupInstructions: 'Use the test collection counter.'
  };

  const missingFoodName = await requestJson(`${baseUrl}/food-posts`, 'POST', {
    ...postBody,
    foodName: ''
  });
  assert.equal(missingFoodName.response.status, 400);

  for (const quantity of ['not-a-number', -1]) {
    const invalidQuantity = await requestJson(`${baseUrl}/food-posts`, 'POST', {
      ...postBody,
      quantity
    });
    assert.equal(invalidQuantity.response.status, 400);
  }

  const invalidDeadline = await requestJson(`${baseUrl}/food-posts`, 'POST', {
    ...postBody,
    pickupDeadline: '2020-01-01T00:00:00.000Z'
  });
  assert.equal(invalidDeadline.response.status, 400);

  const created = await requestJson(`${baseUrl}/food-posts`, 'POST', postBody);
  assert.equal(created.response.status, 201);
  assert.equal(created.payload.data.foodName, postBody.foodName);
  assert.equal(created.payload.data.status, 'available');
  const availableId = created.payload.data.id;
  createdIds.push(availableId);

  const persistedRows = await pool.query(
    'SELECT id FROM food_posts WHERE id = ?',
    [availableId]
  );
  assert.equal(persistedRows[0].length, 1);

  const availableList = await requestJson(`${baseUrl}/food-posts`);
  assert.equal(availableList.response.status, 200);
  assert.ok(availableList.payload.data.some((post) => String(post.id) === String(availableId)));

  const details = await requestJson(`${baseUrl}/food-posts/${availableId}`);
  assert.equal(details.response.status, 200);
  assert.equal(details.payload.data.address, restaurantAddress);
  assert.equal(details.payload.data.description, postBody.description);

  const collected = await requestJson(
    `${baseUrl}/food-posts/${availableId}/status`,
    'PATCH',
    { status: 'collected' }
  );
  assert.equal(collected.response.status, 200);
  assert.equal(collected.payload.data.status, 'collected');

  const invalidTransition = await requestJson(
    `${baseUrl}/food-posts/${availableId}/status`,
    'PATCH',
    { status: 'available' }
  );
  assert.equal(invalidTransition.response.status, 400);

  const expiredCreated = await requestJson(`${baseUrl}/food-posts`, 'POST', {
    ...postBody,
    foodName: 'Scheduler expiry test',
    pickupDeadline: futureIso(90),
    freshnessDeadline: futureIso(120)
  });
  assert.equal(expiredCreated.response.status, 201);
  const expiredId = expiredCreated.payload.data.id;
  createdIds.push(expiredId);

  await pool.query(
    `UPDATE food_posts
     SET pickup_deadline = UTC_TIMESTAMP() + INTERVAL 1 HOUR,
         freshness_deadline = UTC_TIMESTAMP() - INTERVAL 1 MINUTE
     WHERE id = ? AND status = 'available'`,
    [expiredId]
  );

  await pool.query(
    `UPDATE food_posts
     SET pickup_deadline = UTC_TIMESTAMP() - INTERVAL 1 MINUTE,
         freshness_deadline = UTC_TIMESTAMP() + INTERVAL 1 HOUR
     WHERE id = ? AND status = 'collected'`,
    [availableId]
  );

  stopExpiryScheduler = startExpiryScheduler(25);
  const expiryTimeout = Date.now() + 2_000;
  let expiryStatus;
  while (Date.now() < expiryTimeout) {
    const [rows] = await pool.query('SELECT status FROM food_posts WHERE id = ?', [expiredId]);
    expiryStatus = rows[0]?.status;
    if (expiryStatus === 'expired') {
      break;
    }
    await delay(25);
  }
  assert.equal(expiryStatus, 'expired');

  await expireOverduePosts();
  const collectedRows = await pool.query('SELECT status FROM food_posts WHERE id = ?', [availableId]);
  assert.equal(collectedRows[0][0].status, 'collected');

  const availableAfterExpiry = await requestJson(`${baseUrl}/food-posts`);
  assert.ok(!availableAfterExpiry.payload.data.some((post) => String(post.id) === String(expiredId)));
  assert.ok(!availableAfterExpiry.payload.data.some((post) => String(post.id) === String(availableId)));

  const expiredDetails = await requestJson(`${baseUrl}/food-posts/${expiredId}`);
  assert.equal(expiredDetails.payload.data.status, 'expired');
  const collectExpired = await requestJson(
    `${baseUrl}/food-posts/${expiredId}/status`,
    'PATCH',
    { status: 'collected' }
  );
  assert.equal(collectExpired.response.status, 409);
});
