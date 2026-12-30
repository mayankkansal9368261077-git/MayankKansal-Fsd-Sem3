import { Edit2, Trash2, Eye, AlertTriangle } from 'lucide-react';
import ProductImage from './ProductImage';
import { formatCurrency } from '../utils/formatCurrency';
import { getEntityId } from '../utils/apiHelpers';

export default function ProductCard({ product, onView, onEdit, onDelete }) {
  const id = getEntityId(product);
  const stock = Number(product.currentStock ?? product.stock ?? 0);
  const minAlert = Number(product.minStockAlert ?? product.minStock ?? 0);
  const isLow = stock <= minAlert;
  const isOut = stock <= 0;

  return (
    <div className="product-card">
      <div className="product-card-media" onClick={() => onView(id)}>
        <ProductImage
          src={product.imageUrl || product.image}
          alt={product.name}
          className="product-card-img"
        />
        <span
          className={`badge product-card-badge ${
            isOut ? 'badge-red' : isLow ? 'badge-amber' : 'badge-green'
          }`}
        >
          {isLow && <AlertTriangle size={11} />}
          {isOut ? 'Out of Stock' : isLow ? `Low: ${stock}` : `${stock} ${product.unit || 'pcs'}`}
        </span>
      </div>

      <div className="product-card-body">
        <span className="product-card-category">{product.category || 'Uncategorized'}</span>
        <div className="product-card-title" onClick={() => onView(id)}>
          {product.name}
        </div>
        <span className="mono text-muted">SKU: {product.sku || '—'}</span>

        <div className="product-card-prices">
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Selling Price</div>
            <div className="font-bold" style={{ fontSize: 16 }}>
              {formatCurrency(product.sellingPrice)}
            </div>
          </div>
          <div className="text-right">
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Purchase</div>
            <div className="text-muted font-semibold" style={{ fontSize: 13 }}>
              {formatCurrency(product.purchasePrice)}
            </div>
          </div>
        </div>
      </div>

      <div className="product-card-footer">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onView(id)}
        >
          <Eye size={14} /> Details
        </button>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn-icon"
            title="Edit product"
            onClick={() => onEdit(product)}
          >
            <Edit2 size={15} />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon-danger"
            title="Delete product"
            onClick={() => onDelete(product)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
