// Wraps an async route handler so any rejected promise reaches the error handler.
export function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function notFound(req, res) {
  res.status(404).json({ error: 'Route not found.' });
}

export function errorHandler(error, req, res, next) {
  console.error(error);

  // Duplicate key (e.g. email already registered, join code already taken).
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0] || 'value';
    return res.status(409).json({ error: `That ${field} is already taken.` });
  }

  // Mongoose validation error.
  if (error.name === 'ValidationError') {
    const message = Object.values(error.errors)
      .map((entry) => entry.message)
      .join(' ');
    return res.status(400).json({ error: message });
  }

  // Bad ObjectId in the url.
  if (error.name === 'CastError') {
    return res.status(400).json({ error: 'That id is not valid.' });
  }

  res.status(error.status || 500).json({ error: error.message || 'Something went wrong.' });
}
