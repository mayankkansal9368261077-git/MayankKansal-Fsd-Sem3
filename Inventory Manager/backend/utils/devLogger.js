const isDevelopment = process.env.NODE_ENV !== 'production';
const sensitiveField = /password|token|secret|authorization|email|phone|address|gstin|ownername|customername|^name$/i;

const redactRequestBody = (value) => {
  if (Array.isArray(value)) return value.map(redactRequestBody);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, fieldValue]) => [
      key,
      sensitiveField.test(key) ? '[REDACTED]' : redactRequestBody(fieldValue),
    ])
  );
};

const logDatabaseOperation = (operation, req, { error, ...details } = {}) => {
  if (!isDevelopment) return;

  const context = {
    ...details,
    ...(req.user?.userId ? { userId: String(req.user.userId) } : {}),
    ...(req.user?.shopId ? { shopId: String(req.user.shopId) } : {}),
  };

  if (error) {
    context.errorName = error.name;
    if (error.code !== undefined) context.errorCode = error.code;
    console.error(`[db] ${operation} failed`, context);
  } else {
    console.info(`[db] ${operation} succeeded`, context);
  }
};

module.exports = { isDevelopment, logDatabaseOperation, redactRequestBody };
