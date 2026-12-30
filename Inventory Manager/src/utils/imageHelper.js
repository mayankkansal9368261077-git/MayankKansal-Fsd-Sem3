// Default SVG placeholder encoded as data URI so it always loads offline/without external hosts.
export const DEFAULT_PRODUCT_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
      <rect width="320" height="240" fill="#f1f5f9"/>
      <g fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(128, 78)">
        <path d="M56 16L32 4 8 16v32l24 12 24-12V16z"/>
        <path d="M8 16l24 12 24-12"/>
        <path d="M32 28v32"/>
      </g>
      <text x="160" y="168" font-family="Inter, Arial, sans-serif" font-size="13" fill="#64748b" text-anchor="middle">No Product Image</text>
    </svg>
  `);

/**
 * Extracts a Google Drive file ID from common Drive share link formats.
 */
export function extractGoogleDriveFileId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // Format: https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch && fileMatch[1]) return fileMatch[1];

  // Format: https://drive.google.com/open?id=FILE_ID or /uc?export=view&id=FILE_ID
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch && idParamMatch[1] && trimmed.includes('drive.google.com')) {
    return idParamMatch[1];
  }

  // Format: https://drive.google.com/d/FILE_ID
  const shortMatch = trimmed.match(/drive\.google\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (shortMatch && shortMatch[1]) return shortMatch[1];

  return null;
}

/**
 * Converts a Google Drive share link into a direct viewable image URL:
 * https://drive.google.com/uc?export=view&id=FILE_ID
 * Returns regular http(s) URLs untouched.
 */
export function convertGoogleDriveLink(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const fileId = extractGoogleDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/uc?export=view&id=${fileId}`;
  }

  return trimmed;
}

/**
 * Returns the resolved image source for display, falling back to DEFAULT_PRODUCT_IMAGE.
 */
export function getProductImageUrl(url) {
  const converted = convertGoogleDriveLink(url);
  return converted || DEFAULT_PRODUCT_IMAGE;
}

/**
 * Helper to validate whether a string looks like an acceptable URL (or empty).
 */
export function isValidImageUrl(url) {
  if (!url || !url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Attaches an alternate Drive thumbnail URL fallback if uc?export=view is blocked by Drive CORS/cookies.
 */
export function getDriveThumbnailFallback(url) {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return null;
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`;
}
