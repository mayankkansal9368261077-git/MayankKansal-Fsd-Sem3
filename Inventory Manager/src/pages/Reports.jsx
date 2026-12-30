import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Download,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  IndianRupee,
  ShoppingBag,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import { Loading } from '../components/Loading';
import {
  reportsAPI,
  salesAPI,
  purchasesAPI,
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
  formatNumber,
  formatDate,
  exportToCsv,
} from '../utils/formatCurrency';

const REPORT_TABS = [
  { key: 'daily', label: 'Daily Sales' },
  { key: 'monthly', label: 'Monthly Sales & Revenue' },
  { key: 'purchases', label: 'Purchase Reports' },
  { key: 'profit', label: 'Profit Estimation' },
  { key: 'top', label: 'Top Selling Products' },
  { key: 'low', label: 'Low Stock Products' },
  { key: 'valuation', label: 'Stock Valuation' },
];

export default function Reports() {
  const [activeTab, setActiveTab] = useState('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);
  const [summary, setSummary] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState([]);
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    const params = {};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    const errs = [];
    const [sumRes, monRes, salesRes, purRes, prodRes] = await Promise.allSettled([
      reportsAPI.getSummary(params),
      reportsAPI.getMonthly(params),
      salesAPI.getAll(params),
      purchasesAPI.getAll(params),
      productsAPI.getAll(),
    ]);

    if (sumRes.status === 'fulfilled') setSummary(extractObject(sumRes.value.data, ['summary']));
    else { setSummary(null); errs.push(getApiErrorMessage(sumRes.reason, 'GET /reports/summary failed')); }

    if (monRes.status === 'fulfilled') setMonthlyReport(extractList(monRes.value.data, ['monthly', 'months', 'report']));
    else { setMonthlyReport([]); errs.push(getApiErrorMessage(monRes.reason, 'GET /reports/monthly failed')); }

    if (salesRes.status === 'fulfilled') setSales(extractList(salesRes.value.data, ['sales', 'bills']));
    else { setSales([]); errs.push(getApiErrorMessage(salesRes.reason, 'GET /sales failed')); }

    if (purRes.status === 'fulfilled') setPurchases(extractList(purRes.value.data, ['purchases', 'bills']));
    else { setPurchases([]); errs.push(getApiErrorMessage(purRes.reason, 'GET /purchases failed')); }

    if (prodRes.status === 'fulfilled') setProducts(extractList(prodRes.value.data, ['products']));
    else { setProducts([]); errs.push(getApiErrorMessage(prodRes.reason, 'GET /products failed')); }

    setErrors(errs);
    setLoading(false);
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const inRange = useCallback(
    (dateValue) => {
      if (!fromDate && !toDate) return true;
      const d = new Date(dateValue);
      if (Number.isNaN(d.getTime())) return false;
      const iso = d.toISOString().split('T')[0];
      if (fromDate && iso < fromDate) return false;
      if (toDate && iso > toDate) return false;
      return true;
    },
    [fromDate, toDate]
  );

  const filteredSales = useMemo(
    () => sales.filter((s) => inRange(s.billDate || s.date || s.createdAt)),
    [sales, inRange]
  );

  const filteredPurchases = useMemo(
    () => purchases.filter((p) => inRange(p.billDate || p.date || p.createdAt)),
    [purchases, inRange]
  );

  const productById = useMemo(() => {
    const map = new Map();
    products.forEach((p) => map.set(getEntityId(p), p));
    return map;
  }, [products]);

  // Daily Sales aggregation
  const dailySalesRows = useMemo(() => {
    const map = new Map();
    filteredSales.forEach((bill) => {
      const d = new Date(bill.billDate || bill.date || bill.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const key = d.toISOString().split('T')[0];
      const prev = map.get(key) || { date: key, bills: 0, itemsSold: 0, revenue: 0 };
      prev.bills += 1;
      prev.itemsSold += (bill.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0);
      prev.revenue += Number(bill.grandTotal ?? bill.totalAmount ?? bill.total ?? 0);
      map.set(key, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredSales]);

  // Monthly Sales & Revenue
  const monthlyRows = useMemo(() => {
    if (monthlyReport.length > 0) {
      return monthlyReport.map((m) => ({
        month: m.month || m.label || m.period || 'Month',
        sales: Number(m.sales ?? m.salesTotal ?? m.revenue ?? 0),
        revenue: Number(m.revenue ?? m.sales ?? 0),
        purchases: Number(m.purchases ?? m.purchaseTotal ?? 0),
        profit: Number(m.profit ?? (Number(m.revenue ?? m.sales ?? 0) - Number(m.purchases ?? 0))),
      }));
    }
    const map = new Map();
    const touch = (dateVal) => {
      const d = new Date(dateVal);
      if (Number.isNaN(d.getTime())) return null;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      if (!map.has(key)) map.set(key, { key, month: label, sales: 0, revenue: 0, purchases: 0, profit: 0 });
      return map.get(key);
    };
    filteredSales.forEach((s) => {
      const row = touch(s.billDate || s.date || s.createdAt);
      if (row) {
        const amt = Number(s.grandTotal ?? s.totalAmount ?? s.total ?? 0);
        row.sales += amt;
        row.revenue += amt;
      }
    });
    filteredPurchases.forEach((p) => {
      const row = touch(p.billDate || p.date || p.createdAt);
      if (row) row.purchases += Number(p.grandTotal ?? p.totalAmount ?? p.total ?? 0);
    });
    return Array.from(map.values())
      .map((r) => ({ ...r, profit: r.revenue - r.purchases }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [monthlyReport, filteredSales, filteredPurchases]);

  // Top Selling Products
  const topSellingRows = useMemo(() => {
    const map = new Map();
    filteredSales.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const id = it.productId || getEntityId(it.product) || it.productName || it.name;
        const name = it.productName || it.product?.name || it.name || 'Product';
        const qty = Number(it.quantity || 0);
        const rev = Number(
          it.total ?? qty * Number(it.unitPrice ?? it.sellingPrice ?? it.price ?? 0)
        );
        const prev = map.get(id) || { name, unitsSold: 0, revenue: 0 };
        prev.unitsSold += qty;
        prev.revenue += rev;
        map.set(id, prev);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.unitsSold - a.unitsSold);
  }, [filteredSales]);

  // Profit Estimation per product (using real purchase price from catalog)
  const profitRows = useMemo(() => {
    const map = new Map();
    filteredSales.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const pid = it.productId || getEntityId(it.product) || '';
        const catalog = productById.get(pid);
        const name = it.productName || catalog?.name || it.name || 'Product';
        const qty = Number(it.quantity || 0);
        const sellAmt = Number(
          it.total ?? qty * Number(it.unitPrice ?? it.sellingPrice ?? catalog?.sellingPrice ?? 0)
        );
        const unitCost = Number(catalog?.purchasePrice ?? it.purchasePrice ?? 0);
        const costAmt = qty * unitCost;
        const key = pid || name;
        const prev = map.get(key) || { name, qty: 0, salesRevenue: 0, estimatedCost: 0, estimatedProfit: 0 };
        prev.qty += qty;
        prev.salesRevenue += sellAmt;
        prev.estimatedCost += costAmt;
        prev.estimatedProfit += sellAmt - costAmt;
        map.set(key, prev);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.estimatedProfit - a.estimatedProfit);
  }, [filteredSales, productById]);

  // Low Stock Products
  const lowStockRows = useMemo(
    () =>
      products.filter((p) => {
        const qty = Number(p.currentStock ?? p.stock ?? 0);
        const min = Number(p.minStockAlert ?? p.minStock ?? 0);
        return qty <= min;
      }),
    [products]
  );

  // Stock Valuation
  const valuationRows = useMemo(
    () =>
      products.map((p) => {
        const qty = Number(p.currentStock ?? p.stock ?? 0);
        const cost = Number(p.purchasePrice ?? 0);
        const sell = Number(p.sellingPrice ?? 0);
        return {
          name: p.name,
          sku: p.sku || '—',
          category: p.category || 'Uncategorized',
          qty,
          unit: p.unit || 'pcs',
          purchasePrice: cost,
          sellingPrice: sell,
          costValue: qty * cost,
          retailValue: qty * sell,
        };
      }),
    [products]
  );

  const totalSalesAmt = filteredSales.reduce(
    (s, b) => s + Number(b.grandTotal ?? b.totalAmount ?? b.total ?? 0),
    0
  );
  const totalPurchaseAmt = filteredPurchases.reduce(
    (s, b) => s + Number(b.grandTotal ?? b.totalAmount ?? b.total ?? 0),
    0
  );
  const totalEstimatedProfit = profitRows.reduce((s, r) => s + r.estimatedProfit, 0);
  const totalStockValue = valuationRows.reduce((s, r) => s + r.costValue, 0);

  const handleExportCsv = () => {
    switch (activeTab) {
      case 'daily':
        exportToCsv(
          'daily-sales-report.csv',
          [
            { label: 'Date', key: 'date' },
            { label: 'Bills Count', key: 'bills' },
            { label: 'Items Sold', key: 'itemsSold' },
            { label: 'Revenue', key: 'revenue' },
          ],
          dailySalesRows
        );
        break;
      case 'monthly':
        exportToCsv(
          'monthly-sales-revenue-report.csv',
          [
            { label: 'Month', key: 'month' },
            { label: 'Sales', key: 'sales' },
            { label: 'Revenue', key: 'revenue' },
            { label: 'Purchases', key: 'purchases' },
            { label: 'Net Difference', key: 'profit' },
          ],
          monthlyRows
        );
        break;
      case 'purchases':
        exportToCsv(
          'purchase-report.csv',
          [
            { label: 'Bill Number', value: (b) => b.billNumber || b._id },
            { label: 'Date', value: (b) => formatDate(b.billDate || b.date || b.createdAt) },
            { label: 'Supplier', value: (b) => b.supplier?.name || b.supplierName || '' },
            { label: 'Items', value: (b) => (b.items || []).length },
            { label: 'Grand Total', value: (b) => b.grandTotal ?? b.totalAmount ?? b.total ?? 0 },
          ],
          filteredPurchases
        );
        break;
      case 'profit':
        exportToCsv(
          'profit-estimation-report.csv',
          [
            { label: 'Product', key: 'name' },
            { label: 'Qty Sold', key: 'qty' },
            { label: 'Sales Revenue', key: 'salesRevenue' },
            { label: 'Estimated Cost', key: 'estimatedCost' },
            { label: 'Estimated Profit', key: 'estimatedProfit' },
          ],
          profitRows
        );
        break;
      case 'top':
        exportToCsv(
          'top-selling-products.csv',
          [
            { label: 'Product', key: 'name' },
            { label: 'Units Sold', key: 'unitsSold' },
            { label: 'Revenue', key: 'revenue' },
          ],
          topSellingRows
        );
        break;
      case 'low':
        exportToCsv(
          'low-stock-products.csv',
          [
            { label: 'Product', key: 'name' },
            { label: 'SKU', key: 'sku' },
            { label: 'Category', key: 'category' },
            { label: 'Current Stock', value: (p) => p.currentStock ?? p.stock ?? 0 },
            { label: 'Min Alert', value: (p) => p.minStockAlert ?? p.minStock ?? 0 },
          ],
          lowStockRows
        );
        break;
      case 'valuation':
        exportToCsv(
          'stock-valuation-report.csv',
          [
            { label: 'Product', key: 'name' },
            { label: 'SKU', key: 'sku' },
            { label: 'Category', key: 'category' },
            { label: 'Quantity', key: 'qty' },
            { label: 'Purchase Price', key: 'purchasePrice' },
            { label: 'Selling Price', key: 'sellingPrice' },
            { label: 'Cost Value', key: 'costValue' },
            { label: 'Retail Value', key: 'retailValue' },
          ],
          valuationRows
        );
        break;
      default:
        break;
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Analytics</h1>
          <p className="page-subtitle">
            Sales, purchases, profit estimation, low-stock alerts, and stock valuation with CSV export.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadReports}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExportCsv}>
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="alert alert-warning" style={{ flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertCircle size={17} /> Some report endpoints returned errors:
          </div>
          <ul style={{ margin: '0 0 0 20px', padding: 0, fontSize: 12.5 }}>
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Date Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: 14 }}>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <div className="toolbar-group">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label className="form-label" style={{ whiteSpace: 'nowrap' }}>From</label>
                <input
                  type="date"
                  className="form-control"
                  style={{ width: 160 }}
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label className="form-label" style={{ whiteSpace: 'nowrap' }}>To</label>
                <input
                  type="date"
                  className="form-control"
                  style={{ width: 160 }}
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              {(fromDate || toDate) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                >
                  Clear Dates
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="stats-grid stats-grid-4">
        <StatCard
          label="Total Sales"
          value={formatCurrency(summary?.totalSales ?? totalSalesAmt)}
          helper={`${filteredSales.length} sales bill(s)`}
          icon={ShoppingBag}
          variant="blue"
        />
        <StatCard
          label="Total Purchases"
          value={formatCurrency(summary?.totalPurchases ?? totalPurchaseAmt)}
          helper={`${filteredPurchases.length} purchase bill(s)`}
          icon={IndianRupee}
          variant="indigo"
        />
        <StatCard
          label="Estimated Profit"
          value={formatCurrency(summary?.estimatedProfit ?? totalEstimatedProfit)}
          helper="Sales minus catalog cost"
          icon={TrendingUp}
          variant="green"
        />
        <StatCard
          label="Stock Valuation"
          value={formatCurrency(summary?.totalStockValue ?? totalStockValue)}
          helper={`${lowStockRows.length} low-stock item(s)`}
          icon={AlertTriangle}
          variant="amber"
        />
      </div>

      {/* Tabs */}
      <div style={{ marginBottom: 16, overflowX: 'auto' }}>
        <div className="tabs">
          {REPORT_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
              onClick={() => setActiveTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading label="Calculating reports..." />
        </div>
      ) : (
        <div className="card">
          {activeTab === 'daily' && (
            <DataTable
              columns={[
                { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
                { key: 'bills', label: 'Bills Count', align: 'right' },
                { key: 'itemsSold', label: 'Items Sold', align: 'right', render: (r) => formatNumber(r.itemsSold) },
                {
                  key: 'revenue',
                  label: 'Daily Revenue',
                  align: 'right',
                  render: (r) => <span className="font-bold">{formatCurrency(r.revenue)}</span>,
                },
              ]}
              data={dailySalesRows}
              emptyTitle="No daily sales records"
              emptyDescription="Adjust the date filter or record sales bills to view daily performance."
            />
          )}

          {activeTab === 'monthly' && (
            <div>
              {monthlyRows.length > 0 && (
                <div className="card-body" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyRows}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip formatter={(val) => formatCurrency(val)} />
                        <Legend />
                        <Bar dataKey="revenue" name="Monthly Revenue" fill="#2563eb" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="purchases" name="Purchases" fill="#0f172a" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
              <DataTable
                columns={[
                  { key: 'month', label: 'Month', render: (r) => <span className="font-semibold">{r.month}</span> },
                  { key: 'sales', label: 'Monthly Sales', align: 'right', render: (r) => formatCurrency(r.sales) },
                  { key: 'revenue', label: 'Monthly Revenue', align: 'right', render: (r) => formatCurrency(r.revenue) },
                  { key: 'purchases', label: 'Purchases', align: 'right', render: (r) => formatCurrency(r.purchases) },
                  {
                    key: 'profit',
                    label: 'Net Difference',
                    align: 'right',
                    render: (r) => (
                      <span className={`font-bold ${r.profit < 0 ? 'text-danger' : 'text-success'}`}>
                        {formatCurrency(r.profit)}
                      </span>
                    ),
                  },
                ]}
                data={monthlyRows}
                emptyTitle="No monthly data available"
                emptyDescription="Connect GET /api/reports/monthly or add sales/purchase bills."
              />
            </div>
          )}

          {activeTab === 'purchases' && (
            <DataTable
              columns={[
                { key: 'billNumber', label: 'Bill #', render: (b) => <span className="mono font-semibold">{b.billNumber || b._id}</span> },
                { key: 'date', label: 'Date', render: (b) => formatDate(b.billDate || b.date || b.createdAt) },
                { key: 'supplier', label: 'Supplier', render: (b) => b.supplier?.name || b.supplierName || '—' },
                { key: 'items', label: 'Items', align: 'center', render: (b) => (b.items || []).length },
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
              ]}
              data={filteredPurchases}
              emptyTitle="No purchase bills in selected range"
            />
          )}

          {activeTab === 'profit' && (
            <DataTable
              columns={[
                { key: 'name', label: 'Product', render: (r) => <span className="font-semibold">{r.name}</span> },
                { key: 'qty', label: 'Units Sold', align: 'right', render: (r) => formatNumber(r.qty) },
                { key: 'salesRevenue', label: 'Sales Revenue', align: 'right', render: (r) => formatCurrency(r.salesRevenue) },
                { key: 'estimatedCost', label: 'Est. Cost', align: 'right', render: (r) => formatCurrency(r.estimatedCost) },
                {
                  key: 'estimatedProfit',
                  label: 'Est. Profit',
                  align: 'right',
                  render: (r) => (
                    <span className={`font-bold ${r.estimatedProfit < 0 ? 'text-danger' : 'text-success'}`}>
                      {formatCurrency(r.estimatedProfit)}
                    </span>
                  ),
                },
              ]}
              data={profitRows}
              emptyTitle="No profit estimation data"
              emptyDescription="Estimated profit is calculated from recorded sales minus product purchase prices."
            />
          )}

          {activeTab === 'top' && (
            <DataTable
              columns={[
                { key: 'name', label: 'Product', render: (r) => <span className="font-semibold">{r.name}</span> },
                { key: 'unitsSold', label: 'Units Sold', align: 'right', render: (r) => formatNumber(r.unitsSold) },
                { key: 'revenue', label: 'Sales Revenue', align: 'right', render: (r) => <span className="font-bold">{formatCurrency(r.revenue)}</span> },
              ]}
              data={topSellingRows}
              emptyTitle="No sales recorded yet"
            />
          )}

          {activeTab === 'low' && (
            <DataTable
              columns={[
                { key: 'name', label: 'Product', render: (p) => <span className="font-semibold">{p.name}</span> },
                { key: 'sku', label: 'SKU', render: (p) => <span className="mono">{p.sku || '—'}</span> },
                { key: 'category', label: 'Category', render: (p) => p.category || '—' },
                {
                  key: 'currentStock',
                  label: 'Current Stock',
                  align: 'right',
                  render: (p) => (
                    <span className="badge badge-red">
                      {formatNumber(p.currentStock ?? p.stock ?? 0)} {p.unit || 'pcs'}
                    </span>
                  ),
                },
                {
                  key: 'minStockAlert',
                  label: 'Min Alert',
                  align: 'right',
                  render: (p) => formatNumber(p.minStockAlert ?? p.minStock ?? 0),
                },
              ]}
              data={lowStockRows}
              emptyTitle="All products are well-stocked"
              emptyDescription="No products are currently at or below their minimum stock alert."
            />
          )}

          {activeTab === 'valuation' && (
            <DataTable
              columns={[
                { key: 'name', label: 'Product', render: (r) => <span className="font-semibold">{r.name}</span> },
                { key: 'sku', label: 'SKU', render: (r) => <span className="mono">{r.sku}</span> },
                { key: 'category', label: 'Category' },
                { key: 'qty', label: 'Stock Qty', align: 'right', render: (r) => `${formatNumber(r.qty)} ${r.unit}` },
                { key: 'purchasePrice', label: 'Cost / Unit', align: 'right', render: (r) => formatCurrency(r.purchasePrice) },
                { key: 'costValue', label: 'Cost Value', align: 'right', render: (r) => <span className="font-bold">{formatCurrency(r.costValue)}</span> },
                { key: 'retailValue', label: 'Retail Value', align: 'right', render: (r) => formatCurrency(r.retailValue) },
              ]}
              data={valuationRows}
              emptyTitle="No products available for valuation"
            />
          )}
        </div>
      )}
    </div>
  );
}
