// Utility functions for consistent API error responses
export function handleApiError(res, error, defaultMessage) {
  const status = error.status || 500;
  const message = status === 500 ? defaultMessage : (error.message || defaultMessage);
  console.error('API Error:', error);
  res.status(status).json({ error: message });
}