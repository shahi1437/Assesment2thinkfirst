const test = require('node:test');
const assert = require('node:assert/strict');
const { validateFoodPost, ValidationError } = require('../src/foodPostValidation');

const now = new Date('2026-01-01T10:00:00.000Z');
const validPost = {
  foodName: '  Vegetable curry  ',
  restaurantName: 'Green Kitchen',
  address: '12 Market Street',
  contact: 'owner@example.test',
  description: 'Prepared today',
  quantity: '4',
  quantityUnit: 'servings',
  pickupDeadline: '2026-01-01T12:00:00.000Z',
  freshnessDeadline: '2026-01-01T13:00:00.000Z'
};

test('validates required fields and normalizes user-entered values', () => {
  const result = validateFoodPost(validPost, now);
  assert.equal(result.foodName, 'Vegetable curry');
  assert.equal(result.quantity, 4);
  assert.equal(result.pickupInstructions, null);
});

test('rejects a missing food name', () => {
  assert.throws(
    () => validateFoodPost({ ...validPost, foodName: '  ' }, now),
    /Food name is required/
  );
});

test('rejects invalid and negative quantities', () => {
  assert.throws(
    () => validateFoodPost({ ...validPost, quantity: 'not a number' }, now),
    /Quantity must be a positive number/
  );
  assert.throws(
    () => validateFoodPost({ ...validPost, quantity: -2 }, now),
    /Quantity must be a positive number/
  );
});

test('rejects missing deadlines', () => {
  assert.throws(
    () => validateFoodPost({ ...validPost, pickupDeadline: '' }, now),
    ValidationError
  );
});

test('rejects deadlines without timezone and deadlines in the past', () => {
  assert.throws(
    () => validateFoodPost({ ...validPost, pickupDeadline: '2026-01-01T12:00:00' }, now),
    /with a timezone/
  );
  assert.throws(
    () => validateFoodPost({ ...validPost, freshnessDeadline: '2026-01-01T09:00:00.000Z' }, now),
    /must be in the future/
  );
});
