const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
};

const errorHandler = (error, req, res, next) => {
  if (error?.code === 11000) {
    const field =
      (error.keyValue && Object.keys(error.keyValue).find((key) => key !== 'shopId')) ||
      Object.keys(error.keyPattern || {}).find((key) => key !== 'shopId') ||
      Object.keys(error.keyPattern || {})[0] ||
      'field';
    const message = field === 'sku'
      ? 'A product with this SKU already exists in your shop'
      : field === 'billNumber'
        ? 'A bill with this bill number already exists in your shop'
        : `Duplicate value for ${field}`;
    return res.status(409).json({
      success: false,
      message,
    });
  }

  const status =
    error.status ||
    error.statusCode ||
    (error.name === 'CastError' ? 400 : error.name === 'ValidationError' ? 400 : 500);

  return res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : (error.message || 'Request failed'),
  });
};

module.exports = { notFound, errorHandler };
