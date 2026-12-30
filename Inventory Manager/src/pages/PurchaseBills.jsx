import { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Printer,
  FileInput,
  List,
  RefreshCw,
} from 'lucide-react';
import DataTable from '../components/DataTable';
import InvoiceModal from '../components/InvoiceModal';
import { Loading, ErrorState } from '../components/Loading';
import {
  purchasesAPI,
  suppliersAPI,
  productsAPI,
} from '../services/api';
import {
  extractList,
  extractObject,
  getEntityId,
  getApiErrorMessage,
} from '../utils/apiHelpers';
import {
  formatCurrency,
  formatDate,
  getTodayInputValue,
} from '../utils/formatCurrency';
import { useToast } from '../context/ToastContext';

const createLineItem = () => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  productId: '',
  quantity: '1',
  purchasePrice: '',
  discount: '0',
});

export default function PurchaseBills() {
  const toast = useToast();
  const outletContext = useOutletContext();

  const [tab, setTab] = useState('new'); // 'new' | 'list'
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [supplierId, setSupplierId] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(getTodayInputValue());
  const [gstPercent, setGstPercent] = useState('0');
  const [billDiscount, setBillDiscount] = useState('0');
  const [items, setItems] = useState([createLineItem()]);
  const [submitting, setSubmitting] = useState(false);

  const [invoiceBill, setInvoiceBill] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [purRes, supRes, prodRes] = await Promise.all([
        purchasesAPI.getAll(),
        suppliersAPI.getAll(),
        productsAPI.getAll(),
      ]);
      setPurchases(extractList(purRes.data, ['purchases', 'bills']));
      setSuppliers(extractList(supRes.data, ['suppliers']));
      setProducts(extractList(prodRes.data, ['products']));
      outletContext?.refreshAlerts?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load purchase billing data.'));
    } finally {
      setLoading(false);
    }
  }, [outletContext]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleProductChange = (lineId, prodId) => {
    const prod = products.find((p) => getEntityId(p) === prodId);
    setItems((prev) =>
      prev.map((it) =>
        it.id === lineId
          ? {
              ...it,
              productId: prodId,
              purchasePrice: prod ? String(prod.purchasePrice ?? '') : '',
            }
          : it
      )
    );
  };

  const updateLine = (lineId, field, value) => {
    setItems((prev) =>
      prev.map((it) => (it.id === lineId ? { ...it, [field]: value } : it))
    );
  };

  const removeLine = (lineId) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== lineId) : prev));
  };

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => {
      const qty = Math.max(0, Number(it.quantity) || 0);
      const price = Math.max(0, Number(it.purchasePrice) || 0);
      const disc = Math.max(0, Number(it.discount) || 0);
      return sum + Math.max(0, qty * price - disc);
    }, 0);
    const overallDisc = Math.max(0, Number(billDiscount) || 0);
    const taxable = Math.max(0, subtotal - overallDisc);
    const gstRate = Math.max(0, Number(gstPercent) || 0);
    const gstAmount = taxable * (gstRate / 100);
    const grandTotal = taxable + gstAmount;
    return { subtotal, overallDisc, gstRate, gstAmount, grandTotal };
  }, [items, billDiscount, gstPercent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Please select a supplier.');
      return;
    }
    if (!billNumber.trim()) {
      toast.error('Please enter a bill number.');
      return;
    }
    if (!billDate) {
      toast.error('Please select a bill date.');
      return;
    }

    const validItems = items.filter((it) => it.productId && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      toast.error('Add at least one product with quantity greater than 0.');
      return;
    }

    const invalidPrice = validItems.some(
      (it) => it.purchasePrice === '' || Number(it.purchasePrice) < 0
    );
    if (invalidPrice) {
      toast.error('Every product must have a valid purchase price.');
      return;
    }

    const supplierObj = suppliers.find((s) => getEntityId(s) === supplierId);
    const payloadItems = validItems.map((it) => {
      const prod = products.find((p) => getEntityId(p) === it.productId);
      const qty = Number(it.quantity);
      const rate = Number(it.purchasePrice);
      const disc = Number(it.discount) || 0;
      return {
        productId: it.productId,
        productName: prod?.name || 'Product',
        quantity: qty,
        purchasePrice: rate,
        unitPrice: rate,
        discount: disc,
        total: Math.max(0, qty * rate - disc),
      };
    });

    const payload = {
      supplierId,
      billNumber: billNumber.trim(),
      billDate,
      items: payloadItems,
      subtotal: totals.subtotal,
      discount: totals.overallDisc,
      gstPercent: totals.gstRate,
      gstAmount: totals.gstAmount,
      grandTotal: totals.grandTotal,
    };

    setSubmitting(true);
    try {
      const res = await purchasesAPI.create(payload);
      const saved = extractObject(res.data, ['purchase', 'bill']) || {};
      toast.success('Purchase bill saved and stock updated!');

      setInvoiceBill({
        ...payload,
        ...saved,
        supplier: saved.supplier || supplierObj,
        items: saved.items?.length ? saved.items : payloadItems,
      });

      setSupplierId('');
      setBillNumber('');
      setBillDate(getTodayInputValue());
      setGstPercent('0');
      setBillDiscount('0');
      setItems([createLineItem()]);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save purchase bill.'));
    } finally {
      setSubmitting(false);
    }
  };

  const listColumns = [
    {
      key: 'billNumber',
      label: 'Bill #',
      render: (b) => <span className="mono font-semibold">{b.billNumber || b._id}</span>,
    },
    {
      key: 'billDate',
      label: 'Date',
      render: (b) => formatDate(b.billDate || b.date || b.createdAt),
    },
    {
      key: 'supplier',
      label: 'Supplier',
      render: (b) => b.supplier?.name || b.supplierName || '—',
    },
    {
      key: 'items',
      label: 'Items',
      align: 'center',
      render: (b) => (b.items || []).length,
    },
    {
      key: 'grandTotal',
      label: 'Grand Total',
      align: 'right',
      render: (b) => (
        <span className="font-bold">
          {formatCurrency(b.grandTotal ?? b.totalAmount ?? b.total)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Invoice',
      align: 'right',
      render: (b) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setInvoiceBill(b)}
        >
          <Printer size={14} /> View / Print
        </button>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Purchase Bills</h1>
          <p className="page-subtitle">
            Record supplier purchases with live totals, automatic stock-in updates, and printable invoices.
          </p>
        </div>
        <div className="page-actions">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === 'new' ? 'active' : ''}`}
              onClick={() => setTab('new')}
            >
              <FileInput size={15} /> New Purchase Bill
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'list' ? 'active' : ''}`}
              onClick={() => setTab('list')}
            >
              <List size={15} /> Bill History ({purchases.length})
            </button>
          </div>
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading label="Loading purchase billing workspace..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={loadData} />
        </div>
      ) : tab === 'list' ? (
        <div className="card">
          <DataTable
            columns={listColumns}
            data={purchases}
            emptyTitle="No purchase bills recorded yet"
            emptyDescription="Create a new purchase bill to restock products from your suppliers."
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <h2 className="card-title">Bill Information</h2>
            </div>
            <div className="card-body">
              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label">
                    Supplier <span className="required">*</span>
                  </label>
                  <select
                    className="form-control"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                  >
                    <option value="">-- Select Supplier --</option>
                    {suppliers.map((s) => (
                      <option key={getEntityId(s)} value={getEntityId(s)}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Bill Number <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control mono"
                    placeholder="e.g., PUR-2026-001"
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Bill Date <span className="required">*</span>
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <h2 className="card-title">Purchase Line Items</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setItems((prev) => [...prev, createLineItem()])}
              >
                <Plus size={14} /> Add Product Row
              </button>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 220 }}>Product</th>
                    <th style={{ width: 110 }}>Qty</th>
                    <th style={{ width: 140 }}>Purchase Price</th>
                    <th style={{ width: 120 }}>Discount</th>
                    <th className="text-right" style={{ width: 130 }}>Line Total</th>
                    <th style={{ width: 52 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((line) => {
                    const lineTotal = Math.max(
                      0,
                      (Number(line.quantity) || 0) * (Number(line.purchasePrice) || 0) -
                        (Number(line.discount) || 0)
                    );
                    return (
                      <tr key={line.id}>
                        <td>
                          <select
                            className="form-control"
                            value={line.productId}
                            onChange={(e) => handleProductChange(line.id, e.target.value)}
                          >
                            <option value="">-- Choose product --</option>
                            {products.map((p) => (
                              <option key={getEntityId(p)} value={getEntityId(p)}>
                                {p.name} ({p.sku || 'No SKU'})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            className="form-control"
                            value={line.quantity}
                            onChange={(e) => updateLine(line.id, 'quantity', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control"
                            value={line.purchasePrice}
                            onChange={(e) =>
                              updateLine(line.id, 'purchasePrice', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control"
                            value={line.discount}
                            onChange={(e) => updateLine(line.id, 'discount', e.target.value)}
                          />
                        </td>
                        <td className="text-right font-semibold">
                          {formatCurrency(lineTotal)}
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className="btn-icon btn-icon-danger"
                            onClick={() => removeLine(line.id)}
                            disabled={items.length === 1}
                            title="Remove row"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <div className="form-grid" style={{ alignItems: 'end' }}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Overall Discount</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-control"
                      value={billDiscount}
                      onChange={(e) => setBillDiscount(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">GST % (optional)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      className="form-control"
                      value={gstPercent}
                      onChange={(e) => setGstPercent(e.target.value)}
                    />
                  </div>
                </div>

                <div className="bill-summary" style={{ maxWidth: 340, marginLeft: 'auto', width: '100%' }}>
                  <div className="summary-row">
                    <span>Subtotal</span>
                    <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
                  </div>
                  <div className="summary-row">
                    <span>Discount</span>
                    <span>- {formatCurrency(totals.overallDisc)}</span>
                  </div>
                  <div className="summary-row">
                    <span>GST ({totals.gstRate}%)</span>
                    <span>{formatCurrency(totals.gstAmount)}</span>
                  </div>
                  <div className="summary-row total">
                    <span>Grand Total</span>
                    <span style={{ color: 'var(--primary)' }}>
                      {formatCurrency(totals.grandTotal)}
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary btn-lg btn-block"
                    style={{ marginTop: 10 }}
                    disabled={submitting}
                  >
                    {submitting ? 'Saving Purchase Bill...' : 'Save Purchase Bill & Print'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      <InvoiceModal
        isOpen={Boolean(invoiceBill)}
        onClose={() => setInvoiceBill(null)}
        bill={invoiceBill}
        type="purchase"
      />
    </div>
  );
}
