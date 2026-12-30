import { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  ReceiptText,
  List,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import DataTable from '../components/DataTable';
import InvoiceModal from '../components/InvoiceModal';
import { Loading, ErrorState, EmptyState } from '../components/Loading';
import { salesAPI, customersAPI, productsAPI } from '../services/api';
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

export default function SalesBills() {
  const toast = useToast();
  const outletContext = useOutletContext();

  const [tab, setTab] = useState('pos'); // 'pos' | 'list'
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [productSearch, setProductSearch] = useState('');
  const [customerMode, setCustomerMode] = useState('existing'); // 'existing' | 'walkin'
  const [customerId, setCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('Walk-in Customer');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [billDate, setBillDate] = useState(getTodayInputValue());

  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState('0');
  const [gstPercent, setGstPercent] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const [invoiceBill, setInvoiceBill] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [salesRes, custRes, prodRes] = await Promise.all([
        salesAPI.getAll(),
        customersAPI.getAll().catch(() => ({ data: [] })),
        productsAPI.getAll(),
      ]);
      setSales(extractList(salesRes.data, ['sales', 'bills']));
      setCustomers(extractList(custRes.data, ['customers']));
      setProducts(extractList(prodRes.data, ['products']));
      outletContext?.refreshAlerts?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load POS sales data.'));
    } finally {
      setLoading(false);
    }
  }, [outletContext]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const addToCart = (product) => {
    const id = getEntityId(product);
    const available = Number(product.currentStock ?? product.stock ?? 0);
    if (available <= 0) {
      toast.error(`"${product.name}" is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === id);
      if (existing) {
        if (existing.quantity >= available) {
          toast.error(`Only ${available} units available for "${product.name}".`);
          return prev;
        }
        return prev.map((item) =>
          item.productId === id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: id,
          name: product.name,
          sku: product.sku,
          unit: product.unit || 'pcs',
          sellingPrice: Number(product.sellingPrice || 0),
          availableStock: available,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId, nextQtyRaw) => {
    const qty = Number(nextQtyRaw);
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        if (Number.isNaN(qty) || qty < 1) return { ...item, quantity: 1 };
        if (qty > item.availableStock) {
          toast.error(
            `Cannot exceed available stock (${item.availableStock} ${item.unit}) for "${item.name}".`
          );
          return { ...item, quantity: item.availableStock };
        }
        return { ...item, quantity: qty };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + item.quantity * item.sellingPrice,
      0
    );
    const disc = Math.min(subtotal, Math.max(0, Number(discount) || 0));
    const taxable = Math.max(0, subtotal - disc);
    const gstRate = Math.max(0, Number(gstPercent) || 0);
    const gstAmount = taxable * (gstRate / 100);
    const grandTotal = taxable + gstAmount;
    return { subtotal, disc, gstRate, gstAmount, grandTotal };
  }, [cart, discount, gstPercent]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Please add at least one product to the bill.');
      return;
    }

    // Strict stock validation before submission
    const overStock = cart.find((item) => item.quantity > item.availableStock);
    if (overStock) {
      toast.error(
        `Quantity for "${overStock.name}" exceeds available stock (${overStock.availableStock}).`
      );
      return;
    }

    if (customerMode === 'existing' && !customerId) {
      toast.error('Select a customer or switch to Walk-in Customer.');
      return;
    }
    if (customerMode === 'walkin' && !walkInName.trim()) {
      toast.error('Please enter the walk-in customer name.');
      return;
    }

    const selectedCustomer =
      customerMode === 'existing'
        ? customers.find((c) => getEntityId(c) === customerId)
        : { name: walkInName.trim(), phone: walkInPhone.trim() };

    const payloadItems = cart.map((item) => ({
      productId: item.productId,
      productName: item.name,
      quantity: item.quantity,
      sellingPrice: item.sellingPrice,
      unitPrice: item.sellingPrice,
      total: item.quantity * item.sellingPrice,
    }));

    const payload = {
      customerId: customerMode === 'existing' ? customerId : undefined,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      customerPhone: selectedCustomer?.phone || '',
      billDate,
      items: payloadItems,
      subtotal: totals.subtotal,
      discount: totals.disc,
      gstPercent: totals.gstRate,
      gstAmount: totals.gstAmount,
      grandTotal: totals.grandTotal,
    };

    setSubmitting(true);
    try {
      const res = await salesAPI.create(payload);
      const saved = extractObject(res.data, ['sale', 'bill']) || {};
      toast.success('Sales bill created and stock deducted!');

      setInvoiceBill({
        ...payload,
        ...saved,
        customer: saved.customer || selectedCustomer,
        items: saved.items?.length ? saved.items : payloadItems,
      });

      setCart([]);
      setDiscount('0');
      setGstPercent('0');
      setCustomerId('');
      setWalkInName('Walk-in Customer');
      setWalkInPhone('');
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create sales bill.'));
    } finally {
      setSubmitting(false);
    }
  };

  const listColumns = [
    {
      key: 'billNumber',
      label: 'Invoice #',
      render: (b) => <span className="mono font-semibold">{b.billNumber || b.invoiceNumber || b._id}</span>,
    },
    {
      key: 'billDate',
      label: 'Date',
      render: (b) => formatDate(b.billDate || b.date || b.createdAt),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (b) => b.customer?.name || b.customerName || 'Walk-in Customer',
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
          <h1 className="page-title">Sales Bills (POS)</h1>
          <p className="page-subtitle">
            Fast retail point-of-sale billing with live stock checks and printable invoices.
          </p>
        </div>
        <div className="page-actions">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === 'pos' ? 'active' : ''}`}
              onClick={() => setTab('pos')}
            >
              <ReceiptText size={15} /> POS Billing
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'list' ? 'active' : ''}`}
              onClick={() => setTab('list')}
            >
              <List size={15} /> Sales History ({sales.length})
            </button>
          </div>
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading label="Loading POS billing workspace..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={loadData} />
        </div>
      ) : tab === 'list' ? (
        <div className="card">
          <DataTable
            columns={listColumns}
            data={sales}
            emptyTitle="No sales bills yet"
            emptyDescription="Complete a sale in POS Billing to see invoices here."
          />
        </div>
      ) : (
        <div className="pos-layout">
          {/* Left: Product Selector & Cart Table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Select Products</h2>
                <div className="search-box" style={{ maxWidth: 280 }}>
                  <Search size={16} className="search-box-icon" />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search name or SKU..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="card-body">
                {filteredProducts.length === 0 ? (
                  <EmptyState
                    title="No products available"
                    description="Add products first or adjust your search query."
                  />
                ) : (
                  <div className="pos-product-list">
                    {filteredProducts.map((p) => {
                      const stock = Number(p.currentStock ?? p.stock ?? 0);
                      const inCart = cart.find((c) => c.productId === getEntityId(p));
                      const remaining = stock - (inCart?.quantity || 0);
                      return (
                        <button
                          key={getEntityId(p)}
                          type="button"
                          className="pos-product-item"
                          disabled={remaining <= 0}
                          onClick={() => addToCart(p)}
                        >
                          <div className="font-semibold" style={{ fontSize: 13.5 }}>
                            {p.name}
                          </div>
                          <div className="mono text-muted" style={{ fontSize: 11 }}>
                            {p.sku || 'No SKU'}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginTop: 6,
                              width: '100%',
                            }}
                          >
                            <span className="font-bold" style={{ color: 'var(--primary)' }}>
                              {formatCurrency(p.sellingPrice)}
                            </span>
                            <span
                              className={`badge ${
                                stock <= 0
                                  ? 'badge-red'
                                  : remaining <= 5
                                  ? 'badge-amber'
                                  : 'badge-green'
                              }`}
                            >
                              {stock <= 0 ? 'Out' : `${stock} ${p.unit || 'pcs'}`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <ShoppingCart size={17} style={{ color: 'var(--primary)' }} /> Current Bill Items
                </h2>
                <span className="badge badge-blue">{cart.length} item(s)</span>
              </div>
              {cart.length === 0 ? (
                <EmptyState
                  title="Bill is empty"
                  description="Click any in-stock product above to add it to the customer bill."
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th className="text-right">Price</th>
                        <th className="text-center" style={{ width: 155 }}>Qty</th>
                        <th className="text-right">Total</th>
                        <th style={{ width: 48 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map((item) => (
                        <tr key={item.productId}>
                          <td>
                            <div className="font-semibold">{item.name}</div>
                            <div className="text-muted" style={{ fontSize: 11.5 }}>
                              Available: {item.availableStock} {item.unit}
                            </div>
                          </td>
                          <td className="text-right">{formatCurrency(item.sellingPrice)}</td>
                          <td className="text-center">
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                min="1"
                                max={item.availableStock}
                                className="form-control text-center"
                                style={{ width: 58, height: 32, padding: '0 4px' }}
                                value={item.quantity}
                                onChange={(e) => updateCartQty(item.productId, e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                                disabled={item.quantity >= item.availableStock}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          </td>
                          <td className="text-right font-bold">
                            {formatCurrency(item.quantity * item.sellingPrice)}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-icon btn-icon-danger"
                              onClick={() => removeFromCart(item.productId)}
                              title="Remove item"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right: Customer & Totals Checkout Panel */}
          <form className="card" onSubmit={handleCheckout}>
            <div className="card-header">
              <h2 className="card-title">Customer &amp; Summary</h2>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="tabs" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tab-btn ${customerMode === 'existing' ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setCustomerMode('existing')}
                >
                  Saved Customer
                </button>
                <button
                  type="button"
                  className={`tab-btn ${customerMode === 'walkin' ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setCustomerMode('walkin')}
                >
                  Walk-in Customer
                </button>
              </div>

              {customerMode === 'existing' ? (
                <div className="form-group">
                  <label className="form-label">Select Customer</label>
                  <select
                    className="form-control"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">-- Choose customer --</option>
                    {customers.map((c) => (
                      <option key={getEntityId(c)} value={getEntityId(c)}>
                        {c.name} ({c.phone || 'No phone'})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="form-grid">
                  <div className="form-group form-group-full">
                    <label className="form-label">Customer Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                    />
                  </div>
                  <div className="form-group form-group-full">
                    <label className="form-label">Phone (optional)</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Bill Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Discount</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-control"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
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

              <div
                className="bill-summary"
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: 14,
                  marginTop: 4,
                }}
              >
                <div className="summary-row">
                  <span>Subtotal</span>
                  <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
                </div>
                <div className="summary-row">
                  <span>Discount</span>
                  <span>- {formatCurrency(totals.disc)}</span>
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
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting || cart.length === 0}
              >
                <Printer size={17} />
                {submitting ? 'Generating Invoice...' : 'Complete Sale & Print Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}

      <InvoiceModal
        isOpen={Boolean(invoiceBill)}
        onClose={() => setInvoiceBill(null)}
        bill={invoiceBill}
        type="sale"
      />
    </div>
  );
}
