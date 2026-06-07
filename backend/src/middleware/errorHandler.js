/**
 * Centralised error-to-response translator.
 * Express recognises this as an error handler because it takes four args.
 * Controllers throw plain errors; this turns them into HTTP responses with
 * the right status and a non-leaky message.
 */
export const errorHandler = (err, req, res, next) => {
  // Suppress console noise during tests.
  if (process.env.NODE_ENV !== 'test') {
    console.error(err.stack || err);
  }

  // Mongoose schema validation failure → 400 with the message.
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  // Malformed ObjectId in :id params → 400 (not 500).
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID format' });
  }
  // Unique-index violation (e.g. duplicate email) → 409 Conflict.
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ error: `Duplicate ${field}` });
  }

  // Default: a controller may set err.status, otherwise treat as a bug.
  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Internal server error' : err.message,
  });
};
