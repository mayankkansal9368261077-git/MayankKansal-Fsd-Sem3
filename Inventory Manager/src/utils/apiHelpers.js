/**
 * Small helpers to safely read records across typical MERN/Mongoose API response shapes.
 * This does NOT invent or fake data — if a response is empty or errored, it returns empty.
 */

export function getEntityId(item) {
  if (!item) return '';
  return item._id || item.id || '';
}

/**
 * Extracts an array from responses shaped like:
 *   [...] | { data: [...] } | { data: { [key]: [...] } } | { items: [...] }
 */
export function extractList(payload, possibleKeys = []) {
  let current = payload;
  const keys = [...possibleKeys, 'data', 'items', 'results', 'records'];

  while (current && typeof current === 'object' && !Array.isArray(current)) {
    for (const key of keys) {
      if (Array.isArray(current[key])) return current[key];
    }
    if (!current.data || current.data === current) return [];
    current = current.data;
  }

  return Array.isArray(current) ? current : [];
}

/**
 * Extracts a single object from responses shaped like:
 *   { data: {...} } | { [key]: {...} } | {...}
 */
export function extractObject(payload, possibleKeys = []) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;

  for (const key of [...possibleKeys, 'data']) {
    if (payload[key] && typeof payload[key] === 'object' && !Array.isArray(payload[key])) {
      return payload[key];
    }
  }
  return payload;
}

/**
 * Extracts a human-readable error message from an Axios error, including endpoint info.
 */
export function getApiErrorMessage(error, fallback = 'Request failed') {
  if (!error) return fallback;

  const endpoint = error.config?.url ? ` (${(error.config.method || 'GET').toUpperCase()} ${error.config.url})` : '';

  if (error.response) {
    const data = error.response.data;
    const serverMsg =
      (typeof data === 'string' && data) ||
      data?.message ||
      data?.error ||
      (Array.isArray(data?.errors) ? data.errors.map((e) => e.msg || e.message || e).join(', ') : '');

    if (error.response.status === 404) {
      return `${serverMsg || 'Endpoint not available on server'}${endpoint}`;
    }
    return serverMsg ? `${serverMsg}${endpoint}` : `Server responded with ${error.response.status}${endpoint}`;
  }

  if (error.request) {
    return `Cannot reach backend API at http://localhost:5000/api${endpoint}. Make sure the server is running and CORS is enabled.`;
  }

  return error.message || fallback;
}
