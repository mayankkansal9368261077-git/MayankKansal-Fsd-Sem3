import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useOutletContext, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  PlusCircle,
  MinusCircle,
  SlidersHorizontal,
  RefreshCw,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import DataTable from '../components/DataTable';
import { Loading, ErrorState } from '../components/Loading';
import {
  productsAPI,
  suppliersAPI,
  customersAPI,
  stockAPI,
} from '../services/api';
import {
  extractList,
  getEntityId,
  getApiErrorMessage,
} from '../utils/apiHelpers';
import {
  formatNumber,
  getTodayInputValue,
} from '../utils/formatCurrency';
import { useToast } from '../context/ToastContext';

export default function StockManagement() {
  const [searchParams] = useSearchParams();
  const outletContext = useOutletContext();
  const navigate = useNavigate();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    productId: searchParams.get('productId') || '',
    type: 'add',
    quantity: '',
    date: getTodayInputValue(),
    supplierId: '',
    customerId: '',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, supRes, custRes] = await Promise.all([
        productsAPI.getAll(),
        suppliersAPI.getAll().catch(() => ({ data: [] })),
        customersAPI.getAll().catch(() => ({ data: [] })),
      ]);
      const prodList = extractList(prodRes.data, ['products']);
      setProducts(prodList);
      setSuppliers(extractList(supRes.data, ['suppliers']));
      setCustomers(extractList(custRes.data, ['customers']));
      outletContext?.refreshAlerts?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load products for stock management.'));
    } finally {
      setLoading(false);
    }
  }, [outletContext]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedProduct = useMemo(
    () => products.find((p) => getEntityId(p) === form.productId) || null,
    [products, form.productId]
  );

  const validate = () => {
    const errs = {};
    if (!form.productId) errs.productId = 'Please select a product';
    const qty = Number(form.quantity);
    if (form.quantity === '' || Number.isNaN(qty)) {
      errs.quantity = 'Enter a valid quantity';
    } else if (form.type === 'adjust') {
      if (qty < 0) errs.quantity = 'Adjusted stock quantity cannot be negative';
    } else if (qty <= 0) {
      errs.quantity = 'Quantity must be greater than 0';
    } else if (form.type === 'remove' && selectedProduct) {
      const available = Number(selectedProduct.currentStock ?? selectedProduct.stock ?? 0);
      if (qty > available) {
        errs.quantity = `Cannot remove more than available stock (${available})`;
      }
    }
    if (!form.date) errs.date = 'Date is required';
    if (!form.notes.trim()) errs.notes = 'Please provide a reason or note for this transaction';

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      productId: form.productId,
      type: form.type, // 'add' | 'remove' | 'adjust'
      quantity: Number(form.quantity),
      date: form.date,
      notes: form.notes.trim(),
    };
    if (form.type === 'add' && form.supplierId) payload.supplierId = form.supplierId;
    if (form.type === 'remove' && form.customerId) payload.customerId = form.customerId;

    setSubmitting(true);
    try {
      // Do NOT change displayed stock locally — wait for backend success and re-fetch
      await stockAPI.adjust(payload);
      toast.success('Stock transaction saved and recorded in history.');
      setForm((prev) => ({
        ...prev,
        quantity: '',
        supplierId: '',
        customerId: '',
        notes: '',
      }));
      await loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save stock adjustment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Product',
      render: (p) => (
        <div>
          <div className="font-semibold">{p.name}</div>
          <div className="mono text-muted" style={{ fontSize: 11.5 }}>{p.sku || '—'}</div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (p) => p.category || '—' },
    {
      key: 'currentStock',
      label: 'Current Stock',
      align: 'right',
      render: (p) => {
        const s = Number(p.currentStock ?? p.stock ?? 0);
        const min = Number(p.minStockAlert ?? p.minStock ?? 0);
        return (
          <span className={`badge ${s <= 0 ? 'badge-red' : s <= min ? 'badge-amber' : 'badge-green'}`}>
            {s <= min && <AlertTriangle size={11} />}
            {formatNumber(s)} {p.unit || 'pcs'}
          </span>
        );
      },
    },
    {
      key: 'minStockAlert',
      label: 'Min Alert',
      align: 'right',
      render: (p) => formatNumber(p.minStockAlert ?? p.minStock ?? 0),
    },
    {
      key: 'action',
      label: 'History',
      align: 'right',
      render: (p) => (
        <div style={{ display: 'inline-flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setForm((prev) => ({ ...prev, productId: getEntityId(p) }))}
          >
            Select
          </button>
          <button
            type="button"
            className="btn-icon"
            title="View stock history"
            onClick={() => navigate(`/products/${getEntityId(p)}`)}
          >
            <Eye size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stock Management</h1>
          <p className="page-subtitle">
            Manually add, remove, or adjust inventory. Every update is saved to the backend and recorded in stock history.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadAll}>
            <RefreshCw size={15} /> Refresh Stock
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading label="Loading inventory levels..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={loadAll} />
        </div>
      ) : (
        <div className="pos-layout">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <ArrowLeftRight size={18} style={{ color: 'var(--primary)' }} /> Record Stock Transaction
              </h2>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <div className="form-group">
                  <label className="form-label">Transaction Type</label>
                  <div className="tabs" style={{ width: '100%' }}>
                    <button
                      type="button"
                      className={`tab-btn ${form.type === 'add' ? 'active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setForm({ ...form, type: 'add', customerId: '' })}
                    >
                      <PlusCircle size={15} /> Add Stock
                    </button>
                    <button
                      type="button"
                      className={`tab-btn ${form.type === 'remove' ? 'active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setForm({ ...form, type: 'remove', supplierId: '' })}
                    >
                      <MinusCircle size={15} /> Remove Stock
                    </button>
                    <button
                      type="button"
                      className={`tab-btn ${form.type === 'adjust' ? 'active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() =>
                        setForm({ ...form, type: 'adjust', supplierId: '', customerId: '' })
                      }
                    >
                      <SlidersHorizontal size={15} /> Adjust Stock
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Select Product <span className="required">*</span>
                  </label>
                  <select
                    className={`form-control ${formErrors.productId ? 'is-invalid' : ''}`}
                    value={form.productId}
                    onChange={(e) => setForm({ ...form, productId: e.target.value })}
                  >
                    <option value="">-- Choose a product --</option>
                    {products.map((p) => (
                      <option key={getEntityId(p)} value={getEntityId(p)}>
                        {p.name} ({p.sku || 'No SKU'}) — Stock: {p.currentStock ?? p.stock ?? 0}{' '}
                        {p.unit || 'pcs'}
                      </option>
                    ))}
                  </select>
                  {formErrors.productId && (
                    <span className="form-error">{formErrors.productId}</span>
                  )}
                </div>

                {selectedProduct && (
                  <div className="meta-tile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="meta-tile-label">Available Stock (from backend)</div>
                      <div className="meta-tile-value">
                        {formatNumber(selectedProduct.currentStock ?? selectedProduct.stock ?? 0)}{' '}
                        {selectedProduct.unit || 'pcs'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => navigate(`/products/${getEntityId(selectedProduct)}`)}
                    >
                      View History
                    </button>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">
                      {form.type === 'adjust' ? 'New Stock Quantity' : 'Quantity'}{' '}
                      <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      min={form.type === 'adjust' ? '0' : '1'}
                      className={`form-control ${formErrors.quantity ? 'is-invalid' : ''}`}
                      placeholder={
                        form.type === 'adjust'
                          ? 'Enter exact counted stock'
                          : 'Enter units'
                      }
                      value={form.quantity}
                      onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    />
                    {formErrors.quantity && (
                      <span className="form-error">{formErrors.quantity}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      Date <span className="required">*</span>
                    </label>
                    <input
                      type="date"
                      className={`form-control ${formErrors.date ? 'is-invalid' : ''}`}
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                    />
                    {formErrors.date && <span className="form-error">{formErrors.date}</span>}
                  </div>
                </div>

                {form.type === 'add' && (
                  <div className="form-group">
                    <label className="form-label">Supplier (optional)</label>
                    <select
                      className="form-control"
                      value={form.supplierId}
                      onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                    >
                      <option value="">-- Select supplier --</option>
                      {suppliers.map((s) => (
                        <option key={getEntityId(s)} value={getEntityId(s)}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.type === 'remove' && (
                  <div className="form-group">
                    <label className="form-label">Customer (optional)</label>
                    <select
                      className="form-control"
                      value={form.customerId}
                      onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                    >
                      <option value="">-- Select customer --</option>
                      {customers.map((c) => (
                        <option key={getEntityId(c)} value={getEntityId(c)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">
                    Reason / Notes <span className="required">*</span>
                  </label>
                  <textarea
                    className={`form-control ${formErrors.notes ? 'is-invalid' : ''}`}
                    placeholder="e.g., Physical count correction, damaged goods, manual restock..."
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                  {formErrors.notes && <span className="form-error">{formErrors.notes}</span>}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg"
                  disabled={submitting}
                >
                  {submitting ? 'Saving Transaction...' : 'Save Stock Transaction'}
                </button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Current Stock Levels</h2>
              <span className="badge badge-gray">{products.length} products</span>
            </div>
            <DataTable
              columns={columns}
              data={products}
              emptyTitle="No products found"
              emptyDescription="Add products first to manage stock."
            />
          </div>
        </div>
      )}
    </div>
  );
}
