import { useState, useEffect } from 'react';
import {
  DEFAULT_PRODUCT_IMAGE,
  getProductImageUrl,
  getDriveThumbnailFallback,
} from '../utils/imageHelper';

/**
 * Renders a product image with Google Drive share-link conversion,
 * an automatic thumbnail fallback if Drive blocks uc?export=view,
 * and a clean SVG placeholder if no valid image can be loaded.
 */
export default function ProductImage({
  src,
  alt = 'Product',
  className = '',
  style,
}) {
  const [currentSrc, setCurrentSrc] = useState(() => getProductImageUrl(src));
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setCurrentSrc(getProductImageUrl(src));
    setTriedFallback(false);
  }, [src]);

  const handleError = () => {
    if (!triedFallback) {
      const thumbUrl = getDriveThumbnailFallback(src);
      if (thumbUrl && thumbUrl !== currentSrc) {
        setTriedFallback(true);
        setCurrentSrc(thumbUrl);
        return;
      }
    }
    if (currentSrc !== DEFAULT_PRODUCT_IMAGE) {
      setCurrentSrc(DEFAULT_PRODUCT_IMAGE);
    }
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      style={style}
      onError={handleError}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}
