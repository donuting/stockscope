/** Adapts a validator, which returns a list of problems, into route middleware. */
import { createHttpError } from '../utils/httpErrors.js';

export const validateBody = (validator, message) => (req, res, next) => {
  const details = validator(req.body ?? {});
  next(details.length > 0 ? createHttpError(400, message, details) : undefined);
};
