const express = require('express');
const model = require('./foodPostModel');
const { validateFoodPost, ValidationError } = require('./foodPostValidation');

const router = express.Router();
const validStatuses = new Set(['available', 'collected', 'expired', 'all']);

router.post('/', async (request, response, next) => {
  try {
    const post = validateFoodPost(request.body);
    const created = await model.createFoodPost(post);
    response.status(201).json({ data: created });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (request, response, next) => {
  try {
    const status = request.query.status || 'available';
    if (!validStatuses.has(status)) {
      throw new ValidationError('Status must be available, collected, expired, or all.');
    }
    response.json({ data: await model.listFoodPosts(status) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (request, response, next) => {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new ValidationError('Food post id must be a positive integer.');
    }
    await model.expireOverduePosts();
    const post = await model.getFoodPost(id);
    if (!post) {
      return response.status(404).json({ error: 'Food post not found.' });
    }
    return response.json({ data: post });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/status', async (request, response, next) => {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new ValidationError('Food post id must be a positive integer.');
    }
    if (!request.body || request.body.status !== 'collected') {
      throw new ValidationError('Only the collected status can be set manually.');
    }

    const post = await model.markFoodPostCollected(id);
    if (!post) {
      return response.status(404).json({ error: 'Food post not found.' });
    }
    return response.json({ data: post });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
