const REQUIRED_FIELDS = ['ticker', 'price', 'high', 'low', 'volume', 'delta'];
const NUMERIC_FIELDS = ['price', 'high', 'low', 'volume', 'delta'];
const REQUIRED_TRADE_FIELDS = ['ticker', 'quantity'];

/**
 * Validates a stock payload before it ever touches Prisma.
 * Returns { valid, errors } instead of throwing, so the controller
 * decides how to respond.
 */
export function validateStockPayload(body = {}) {
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      errors.push(`"${field}" is required`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  if (typeof body.ticker !== 'string' || body.ticker.trim().length === 0) {
    errors.push('"ticker" must be a non-empty string');
  }

  for (const field of NUMERIC_FIELDS) {
    if (Number.isNaN(Number(body[field]))) {
      errors.push(`"${field}" must be a number`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// userId is intentionally not validated here — it comes from the
// authenticated JWT (req.userId), never from the request body.
export function validateTradePayload(body = {}) {
  const errors = [];

  for (const field of REQUIRED_TRADE_FIELDS) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      errors.push(`"${field}" is required`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  if (typeof body.ticker !== 'string' || body.ticker.trim().length === 0) {
    errors.push('"ticker" must be a non-empty string');
  }

  if (!Number.isInteger(Number(body.quantity)) || Number(body.quantity) <= 0) {
    errors.push('"quantity" must be a positive integer');
  }

  return { valid: errors.length === 0, errors };
}
