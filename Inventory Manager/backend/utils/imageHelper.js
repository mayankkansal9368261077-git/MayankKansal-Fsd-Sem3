const normalizeGoogleDriveUrl = (value) => {
  if (!value || typeof value !== 'string') return '';
  const url = value.trim();

  let fileId = '';
  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  const queryMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (fileMatch) fileId = fileMatch[1];
  else if (queryMatch) fileId = queryMatch[1];

  if (fileId) return `https://drive.google.com/uc?export=view&id=${fileId}`;
  if (/^https?:\/\/(?:www\.)?drive\.google\.com/i.test(url)) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return null;
};

module.exports = { normalizeGoogleDriveUrl };
