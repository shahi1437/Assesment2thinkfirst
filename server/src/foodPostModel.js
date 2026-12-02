const { createHash } = require('node:crypto');
const pool = require('./db');

const postColumns = `
  fp.id,
  r.restaurant_name AS restaurantName,
  r.address,
  r.contact,
  fp.food_name AS foodName,
  fp.description,
  fp.quantity,
  fp.quantity_unit AS quantityUnit,
  fp.pickup_deadline AS pickupDeadline,
  fp.freshness_deadline AS freshnessDeadline,
  fp.pickup_instructions AS pickupInstructions,
  fp.status,
  fp.created_at AS createdAt,
  fp.updated_at AS updatedAt,
  fp.collected_at AS collectedAt`;

async function expireOverduePosts() {
  await pool.query(
    `UPDATE food_posts
     SET status = 'expired'
     WHERE status = 'available'
       AND LEAST(pickup_deadline, freshness_deadline) <= UTC_TIMESTAMP()`
  );
}

async function createFoodPost(post) {
  const connection = await pool.getConnection();
  let foodPostId;
  try {
    await connection.beginTransaction();
    const identityHash = createHash('sha256')
      .update(`${post.restaurantName.toLowerCase()}\0${post.address.toLowerCase()}`)
      .digest();
    const [restaurantResult] = await connection.query(
      `INSERT INTO restaurants (restaurant_name, address, contact, identity_hash)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id),
         contact = COALESCE(VALUES(contact), contact)`,
      [post.restaurantName, post.address, post.contact, identityHash]
    );
    const restaurantId = restaurantResult.insertId;
    const [result] = await connection.query(
      `INSERT INTO food_posts
        (restaurant_id, food_name, description, quantity, quantity_unit,
         pickup_deadline, freshness_deadline, pickup_instructions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        restaurantId,
        post.foodName,
        post.description,
        post.quantity,
        post.quantityUnit,
        post.pickupDeadline,
        post.freshnessDeadline,
        post.pickupInstructions
      ]
    );
    await connection.commit();
    foodPostId = result.insertId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return getFoodPost(foodPostId);
}

async function listFoodPosts(status) {
  await expireOverduePosts();
  const whereClause = status === 'all' ? '' : 'WHERE fp.status = ?';
  const parameters = status === 'all' ? [] : [status];
  const [rows] = await pool.query(
    `SELECT ${postColumns}
     FROM food_posts fp
     INNER JOIN restaurants r ON r.id = fp.restaurant_id
     ${whereClause}
     ORDER BY CASE fp.status WHEN 'available' THEN 0 WHEN 'collected' THEN 1 ELSE 2 END,
       fp.pickup_deadline ASC`,
    parameters
  );
  return rows;
}

async function getFoodPost(id) {
  const [rows] = await pool.query(
    `SELECT ${postColumns}
     FROM food_posts fp
     INNER JOIN restaurants r ON r.id = fp.restaurant_id
     WHERE fp.id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function markFoodPostCollected(id) {
  await expireOverduePosts();
  const [result] = await pool.query(
    `UPDATE food_posts
     SET status = 'collected', collected_at = UTC_TIMESTAMP()
    WHERE id = ? AND status = 'available'
      AND pickup_deadline > UTC_TIMESTAMP()
      AND freshness_deadline > UTC_TIMESTAMP()`,
    [id]
  );

  if (result.affectedRows === 0) {
    await expireOverduePosts();
    const existing = await getFoodPost(id);
    if (!existing) {
      return null;
    }

    const error = new Error(`Food post is already ${existing.status}.`);
    error.statusCode = 409;
    throw error;
  }

  return getFoodPost(id);
}

module.exports = {
  createFoodPost,
  expireOverduePosts,
  getFoodPost,
  listFoodPosts,
  markFoodPostCollected
};
