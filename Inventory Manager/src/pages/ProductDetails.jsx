import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  AlertTriangle,
  RefreshCw,
  Clock,
} from 'lucide-react';
import ProductImage from '../components/ProductImage';
import DataTable from '../components/DataTable';
import { Loading, ErrorState } from '../components/Loading';
import { productsAPI } from '../services/api';
import {
  extractList,
  extractObject,
  getEntityId,
  getApiErrorMessage,
} from '../utils/apiHelpers';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
} from '../utils/formatCurrency';

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    setHistoryError('');

    // Fetch product info (fallback to GET /products lookup if GET /products/:id is absent)
    try {
      let found = null;
      try {
        const prodRes = await productsAPI.getById(id);
        found = extractObject(prodRes.data, ['product']);
      } catch (singleErr) {
        if (singleErr.response?.status === 404) {
          const allRes = await productsAPI.getAll();
          const allList = extractList(allRes.data, ['products']);
          found = allList.find((item) => getEntityId(item) === id) || null;
        } else {
          throw singleErr;
        }
      }

      if (!found) {
        setError('Product not found in this shop workspace.');
        setLoading(false);
        return;
      }
      setProduct(found);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load product details.'));
      setLoading(false);
      return;
    }

    // Fetch chronological stock history from GET /products/:id/history
    try {
      const histRes = await productsAPI.getHistory(id);
      const list = extractList(histRes.data, ['history', 'transactions', 'movements']);
      const sorted = [...list].sort(
        (a, b) =>
          new Date(a.date || a.createdAt || 0) -
          new Date(b.date || b.createdAt || 0)
      );
      setHistory(sorted);
    } catch (err) {
      setHistory([]);
      setHistoryError(getApiErrorMessage(err, 'Unable to load stock history.'));
    }

    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const historyColumns = [
    {
      key: 'date',
      label: 'Date & Time',
      render: (r) => formatDateTime(r.date || r.createdAt),
    },
    {
      key: 'type',
      label: 'Transaction Type',
      render: (r) => {
        const t = String(r.type || r.transactionType || '').toLowerCase();
        const isAdd =
          t.includes('add') || t.includes('purchase') || t.includes('in');
        const isRemove =
          t.includes('remove') || t.includes('sale') || t.includes('out');
        return (
          <span
            className={`badge ${
              isAdd ? 'badge-green' : isRemove ? 'badge-red' : 'badge-blue'
            }`}
          >
            {r.type || r.transactionType || 'Adjustment'}
          </span>
        );
      },
    },
    {
      key: 'quantity',
      label: 'Qty Added / Removed',
      align: 'right',
      render: (r) => {
        const q = Number(r.quantityChange ?? r.quantity ?? 0);
        const t = String(r.type || r.transactionType || '').toLowerCase();
        const isOut =
          q < 0 || t.includes('remove') || t.includes('sale') || t.includes('out');
        const display = q < 0 ? q : isOut ? -Math.abs(q) : Math.abs(q);
        return (
          <span
            className={`font-bold ${display < 0 ? 'text-danger' : 'text-success'}`}
          >
            {display > 0 ? `+${formatNumber(display)}` : formatNumber(display)}
          </span>
        );
      },
    },
    {
      key: 'supplier',
      label: 'Supplier',
      render: (r) => r.supplierName || r.supplier?.name || '—',
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (r) => r.customerName || r.customer?.name || '—',
    },
    {
      key: 'reference',
      label: 'Bill Reference',
      render: (r) => (
        <span className="mono text-muted">
          {r.reference || r.billNumber || r.referenceBill || '—'}
        </span>
      ),
    },
    {
      key: 'notes',
      label: 'Notes',
      render: (r) => r.notes || r.reason || '—',
    },
  ];

  if (loading) {
    return (
      <div className="card">
        <Loading label="Loading product details and stock history..." />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ marginBottom: 16 }}
          onClick={() => navigate('/products')}
        >
          <ArrowLeft size={15} /> Back to Products
        </button>
        <div className="card">
          <ErrorState message={error} onRetry={loadDetails} />
        </div>
      </div>
    );
  }

  const stock = Number(product.currentStock ?? product.stock ?? 0);
  const minAlert = Number(product.minStockAlert ?? product.minStock ?? 0);
  const isLow = stock <= minAlert;

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/products')}
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div>
            <h1 className="page-title">{product.name}</h1>
            <p className="page-subtitle">
              SKU: <span className="mono">{product.sku || '—'}</span> &middot;{' '}
              {product.category || 'Uncategorized'}
            </p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadDetails}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(`/stock?productId=${getEntityId(product)}`)}
          >
            <ArrowLeftRight size={15} /> Adjust Stock
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-body">
          <div className="detail-hero">
            <ProductImage
              src={product.imageUrl || product.image}
              alt={product.name}
              className="detail-image"
            />
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <span className="badge badge-blue">
                  {product.category || 'Uncategorized'}
                </span>
                <span
                  className={`badge ${
                    stock <= 0 ? 'badge-red' : isLow ? 'badge-amber' : 'badge-green'
                  }`}
                >
                  {isLow && <AlertTriangle size={12} />}
                  {stock <= 0
                    ? 'Out of Stock'
                    : isLow
                    ? 'Low Stock Warning'
                    : 'In Stock'}
                </span>
              </div>

              <div className="detail-meta-grid">
                <div className="meta-tile">
                  <div className="meta-tile-label">SKU</div>
                  <div className="meta-tile-value mono">{product.sku || '—'}</div>
                </div>
                <div className="meta-tile">
                  <div className="meta-tile-label">Purchase Price</div>
                  <div className="meta-tile-value">
                    {formatCurrency(product.purchasePrice)}
                  </div>
                </div>
                <div className="meta-tile">
                  <div className="meta-tile-label">Selling Price</div>
                  <div className="meta-tile-value" style={{ color: 'var(--primary)' }}>
                    {formatCurrency(product.sellingPrice)}
                  </div>
                </div>
                <div className="meta-tile">
                  <div className="meta-tile-label">Available Stock</div>
                  <div
                    className={`meta-tile-value ${isLow ? 'text-danger' : 'text-success'}`}
                  >
                    {formatNumber(stock)} {product.unit || 'pcs'}
                  </div>
                </div>
                <div className="meta-tile">
                  <div className="meta-tile-label">Minimum Stock Level</div>
                  <div className="meta-tile-value">
                    {formatNumber(minAlert)} {product.unit || 'pcs'}
                  </div>
                </div>
                <div className="meta-tile">
                  <div className="meta-tile-label">Margin / Unit</div>
                  <div className="meta-tile-value">
                    {formatCurrency(
                      Number(product.sellingPrice || 0) -
                        Number(product.purchasePrice || 0)
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Clock size={17} style={{ color: 'var(--primary)' }} /> Stock History
            </h2>
            <p className="page-subtitle" style={{ fontSize: 12.5 }}>
              Chronological record of stock additions, removals, purchases, and sales.
            </p>
          </div>
          <span className="badge badge-gray">{history.length} entries</span>
        </div>
        <DataTable
          columns={historyColumns}
          data={history}
          error={historyError}
          onRetry={loadDetails}
          emptyTitle="No stock history yet"
          emptyDescription="Stock transactions recorded for this product will appear here in chronological order."
        />
      </div>
    </div>
  );
}
