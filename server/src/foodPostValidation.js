const allowedUnits = new Set(['servings', 'kg', 'boxes', 'items']);

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

function parseFutureDate(value, label, now) {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new ValidationError(`${label} must be an ISO datetime with a timezone.`);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() <= now.getTime()) {
    throw new ValidationError(`${label} must be in the future.`);
  }

  return date;
}

function validateFoodPost(input, now = new Date()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('A food post object is required.');
  }

  const foodName = typeof input.foodName === 'string' ? input.foodName.trim() : '';
  const restaurantName = typeof input.restaurantName === 'string'
    ? input.restaurantName.trim()
    : '';
  const address = typeof input.address === 'string'
    ? input.address.trim()
    : '';
  const contact = input.contact == null ? null : input.contact;
  const description = input.description == null ? null : input.description;
  const quantityInput = input.quantity;
  const quantity = Number(quantityInput);

  if (!foodName || foodName.length > 160) {
    throw new ValidationError('Food name is required and must be 160 characters or fewer.');
  }
  if (!restaurantName || restaurantName.length > 120) {
    throw new ValidationError('Restaurant name is required and must be 120 characters or fewer.');
  }
  if (!address || address.length > 255) {
    throw new ValidationError('Restaurant address is required and must be 255 characters or fewer.');
  }
  if (
    (typeof quantityInput !== 'number' && typeof quantityInput !== 'string')
    || (typeof quantityInput === 'string' && !quantityInput.trim())
    || !Number.isFinite(quantity)
    || quantity <= 0
    || quantity > 99999999.99
  ) {
    throw new ValidationError('Quantity must be a positive number.');
  }
  if (!allowedUnits.has(input.quantityUnit)) {
    throw new ValidationError('Quantity unit must be servings, kg, boxes, or items.');
  }
  if (contact != null && (typeof contact !== 'string' || contact.trim().length > 255)) {
    throw new ValidationError('Contact must be text with at most 255 characters.');
  }
  if (description != null && (typeof description !== 'string' || description.trim().length > 2000)) {
    throw new ValidationError('Description must be text with at most 2000 characters.');
  }

  const pickupDeadline = parseFutureDate(input.pickupDeadline, 'Pickup deadline', now);
  const freshnessDeadline = parseFutureDate(
    input.freshnessDeadline,
    'Freshness deadline',
    now
  );
  if (input.pickupInstructions != null && typeof input.pickupInstructions !== 'string') {
    throw new ValidationError('Pickup instructions must be text.');
  }
  const pickupInstructions = input.pickupInstructions?.trim() || null;

  if (pickupInstructions && pickupInstructions.length > 500) {
    throw new ValidationError('Pickup instructions must be 500 characters or fewer.');
  }

  return {
    foodName,
    restaurantName,
    address,
    contact: contact?.trim() || null,
    description: description?.trim() || null,
    quantity,
    quantityUnit: input.quantityUnit,
    pickupDeadline,
    freshnessDeadline,
    pickupInstructions: pickupInstructions || null
  };
}

module.exports = { ValidationError, validateFoodPost };
