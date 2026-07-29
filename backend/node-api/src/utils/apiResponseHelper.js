// Utility functions for consistent API responses
function handleApiError(res, error, defaultMessage) {
  const status = error.status || 500;
  const message = error.message || defaultMessage;
  // Log the error for debugging (in production, you might want to use a proper logger)
  console.error('API Error:', error);
  res.status(status).json({ error: message });
}

function handleApiSuccess(res, data, message = 'Success') {
  res.status(200).json({ success: true, message, data });
}

module.exports = { handleApiError, handleApiSuccess };