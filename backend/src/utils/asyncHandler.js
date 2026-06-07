/**
 * Wraps an async Express handler so any rejected promise is forwarded to the
 * error middleware via next(). Without this, an unhandled rejection inside a
 * controller would leave the request hanging.
 *
 * Usage:
 *   router.get('/x', asyncHandler(async (req, res) => { ... }));
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
