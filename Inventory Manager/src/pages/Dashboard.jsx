import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Boxes,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  AlertCircle,
  Plus,
  ReceiptText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import { Loading, EmptyState } from '../components/Loading';
import {
  reportsAPI,
  productsAPI,
  salesAPI,
  purchasesAPI,
} from '../services/api';
import {
  extractList,
  extractObject,
  getApiErrorMessage,
} from '../utils/apiHelpers';
import {
  formatCurrency,
  formatNumber,
  formatDate,
} from '../utils/formatCurrency';
import { useAuth } from '../context/AuthContext';

const PIE_COLORS = ['#2563eb', '#059669', '#f59e0b', '#6366f1', '#0891b2', '#ec4899', '#64748b'];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [endpointErrors, setEndpointErrors] = useState([]);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    const errors = [];

    const results = await Promise.allSettled([
      reportsAPI.getSummary(),
      reportsAPI.getMonthly(),
      productsAPI.getAll(),
      salesAPI.getAll(),
      purchasesAPI.getAll(),
    ]);

    const [summaryRes, monthlyRes, productsRes, salesRes, purchasesRes] = results;

    if (summaryRes.status === 'fulfilled') {
      setSummary(extractObject(summaryRes.value.data, ['summary']));
    } else {
      setSummary(null);
      errors.push(getApiErrorMessage(summaryRes.reason, 'GET /reports/summary failed'));
    }

    if (monthlyRes.status === 'fulfilled') {
      setMonthly(extractList(monthlyRes.value.data, ['monthly', 'months', 'report']));
    } else {
      setMonthly([]);
      errors.push(getApiErrorMessage(monthlyRes.reason, 'GET /reports/monthly failed'));
    }

    if (productsRes.status === 'fulfilled') {
      setProducts(extractList(productsRes.value.data, ['products']));
    } else {
      setProducts([]);
      errors.push(getApiErrorMessage(productsRes.reason, 'GET /products failed'));
    }

    if (salesRes.status === 'fulfilled') {
      setSales(extractList(salesRes.value.data, ['sales', 'bills']));
    } else {
      setSales([]);
      errors.push(getApiErrorMessage(salesRes.reason, 'GET /sales failed'));
    }

    if (purchasesRes.status === 'fulfilled') {
      setPurchases(extractList(purchasesRes.value.data, ['purchases', 'bills']));
    } else {
      setPurchases([]);
      errors.push(getApiErrorMessage(purchasesRes.reason, 'GET /purchases failed'));
    }

    setEndpointErrors(errors);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Compute real metrics strictly from backend responses (preferring /reports/summary fields if present)
  const metrics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const calcTotalProducts = products.length;
    const calcTotalQty = products.reduce(
      (acc, p) => acc + Number(p.currentStock ?? p.stock ?? 0),
      0
    );
    const calcStockValue = products.reduce((acc, p) => {
      const qty = Number(p.currentStock ?? p.stock ?? 0);
      const cost = Number(p.purchasePrice ?? p.costPrice ?? p.sellingPrice ?? 0);
      return acc + qty * cost;
    }, 0);
    const calcLowStock = products.filter((p) => {
      const qty = Number(p.currentStock ?? p.stock ?? 0);
      const min = Number(p.minStockAlert ?? p.minStock ?? 0);
      return qty <= min;
    }).length;

    const calcTodaySales = sales.reduce((acc, bill) => {
      const d = bill.billDate || bill.date || bill.createdAt || '';
      if (String(d).startsWith(todayStr)) {
        return acc + Number(bill.grandTotal ?? bill.totalAmount ?? bill.total ?? 0);
      }
      return acc;
    }, 0);

    const calcMonthlyRevenue = sales.reduce((acc, bill) => {
      const d = new Date(bill.billDate || bill.date || bill.createdAt);
      if (
        !Number.isNaN(d.getTime()) &&
        d.getMonth() === currentMonth &&
        d.getFullYear() === currentYear
      ) {
        return acc + Number(bill.grandTotal ?? bill.totalAmount ?? bill.total ?? 0);
      }
      return acc;
    }, 0);

    return {
      totalProducts: summary?.totalProducts ?? calcTotalProducts,
      totalStockQuantity: summary?.totalStockQuantity ?? summary?.totalQuantity ?? calcTotalQty,
      totalStockValue: summary?.totalStockValue ?? summary?.stockValue ?? calcStockValue,
      todaySales: summary?.todaySales ?? summary?.todaysSales ?? calcTodaySales,
      monthlyRevenue: summary?.monthlyRevenue ?? summary?.monthlySales ?? calcMonthlyRevenue,
      lowStockProducts: summary?.lowStockProducts ?? summary?.lowStockCount ?? calcLowStock,
    };
  }, [summary, products, sales]);

  // Chart 1 & 2: Normalize monthly data from /reports/monthly, falling back to real sales/purchases aggregation
  const monthlyChartData = useMemo(() => {
    if (monthly.length > 0) {
      return monthly.map((m) => ({
        month: m.month || m.label || m.period || 'Month',
        sales: Number(m.sales ?? m.salesTotal ?? m.revenue ?? 0),
        revenue: Number(m.revenue ?? m.sales ?? 0),
        purchases: Number(m.purchases ?? m.purchaseTotal ?? 0),
      }));
    }

    const bucket = new Map();
    const addToBucket = (dateVal, field, amount) => {
      const d = new Date(dateVal);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const existing = bucket.get(key) || { key, month: label, sales: 0, revenue: 0, purchases: 0 };
      existing[field] += Number(amount || 0);
      if (field === 'sales') existing.revenue += Number(amount || 0);
      bucket.set(key, existing);
    };

    sales.forEach((s) =>
      addToBucket(
        s.billDate || s.date || s.createdAt,
        'sales',
        s.grandTotal ?? s.totalAmount ?? s.total
      )
    );
    purchases.forEach((p) =>
      addToBucket(
        p.billDate || p.date || p.createdAt,
        'purchases',
        p.grandTotal ?? p.totalAmount ?? p.total
      )
    );

    return Array.from(bucket.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [monthly, sales, purchases]);

  // Chart 3: Top Selling Products (from summary.topSellingProducts or real sales items)
  const topProductsData = useMemo(() => {
    if (Array.isArray(summary?.topSellingProducts) && summary.topSellingProducts.length > 0) {
      return summary.topSellingProducts.slice(0, 6).map((item) => ({
        name: item.name || item.productName || 'Product',
        quantity: Number(item.quantity ?? item.totalSold ?? item.sold ?? 0),
      }));
    }

    const tally = new Map();
    sales.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const name = it.productName || it.product?.name || it.name || 'Unnamed Product';
        tally.set(name, (tally.get(name) || 0) + Number(it.quantity || 0));
      });
    });

    return Array.from(tally.entries())
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6);
  }, [summary, sales]);

  // Chart 4: Stock Category Distribution (from real products)
  const categoryData = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      const cat = p.category || 'Uncategorized';
      const qty = Number(p.currentStock ?? p.stock ?? 0);
      map.set(cat, (map.get(cat) || 0) + qty);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [products]);

  // Recent transactions table (from backend summary.recentTransactions or real sales + purchases)
  const recentTransactions = useMemo(() => {
    if (Array.isArray(summary?.recentTransactions) && summary.recentTransactions.length > 0) {
      return summary.recentTransactions;
    }

    const rows = [];
    sales.forEach((bill) => {
      const ref = bill.billNumber || bill.invoiceNumber || bill._id || '—';
      const date = bill.billDate || bill.date || bill.createdAt;
      const customer = bill.customer?.name || bill.customerName || 'Walk-in Customer';
      (bill.items || []).forEach((it, idx) => {
        rows.push({
          id: `sale-${bill._id || ref}-${idx}`,
          date,
          product: it.productName || it.product?.name || it.name || 'Product',
          type: 'Sale',
          quantity: Number(it.quantity || 0),
          party: customer,
          reference: ref,
        });
      });
    });

    purchases.forEach((bill) => {
      const ref = bill.billNumber || bill.invoiceNumber || bill._id || '—';
      const date = bill.billDate || bill.date || bill.createdAt;
      const supplier = bill.supplier?.name || bill.supplierName || 'Supplier';
      (bill.items || []).forEach((it, idx) => {
        rows.push({
          id: `purchase-${bill._id || ref}-${idx}`,
          date,
          product: it.productName || it.product?.name || it.name || 'Product',
          type: 'Purchase',
          quantity: Number(it.quantity || 0),
          party: supplier,
          reference: ref,
        });
      });
    });

    return rows
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 10);
  }, [summary, sales, purchases]);

  const txColumns = [
    {
      key: 'date',
      label: 'Date',
      render: (r) => formatDate(r.date || r.createdAt),
    },
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <span className="font-semibold">
          {r.productName || r.product?.name || r.product || '—'}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Transaction Type',
      render: (r) => {
        const t = String(r.type || r.transactionType || '').toLowerCase();
        const isOut = t.includes('sale') || t.includes('out') || t.includes('remove');
        return (
          <span className={`badge ${isOut ? 'badge-red' : 'badge-green'}`}>
            {r.type || r.transactionType || 'Transaction'}
          </span>
        );
      },
    },
    {
      key: 'quantity',
      label: 'Quantity',
      align: 'right',
      render: (r) => <span className="font-semibold">{formatNumber(r.quantity)}</span>,
    },
    {
      key: 'party',
      label: 'Supplier / Customer',
      render: (r) =>
        r.party || r.supplierName || r.customerName || r.supplier?.name || r.customer?.name || '—',
    },
    {
      key: 'reference',
      label: 'Reference Bill',
      render: (r) => (
        <span className="mono text-muted">
          {r.reference || r.billNumber || r.referenceBill || '—'}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Overview for <strong>{user?.shopName || 'your shop'}</strong>
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchDashboardData}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/products')}
          >
            <Plus size={15} /> Add Product
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/sales')}
          >
            <ReceiptText size={15} /> New Sale Bill
          </button>
        </div>
      </div>

      {endpointErrors.length > 0 && (
        <div className="alert alert-warning" style={{ flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertCircle size={17} />
            Some backend API endpoints could not be loaded:
          </div>
          <ul style={{ margin: '0 0 0 20px', padding: 0, fontSize: 12.5 }}>
            {endpointErrors.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <div className="card">
          <Loading label="Loading shop dashboard metrics..." />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              label="Total Products"
              value={formatNumber(metrics.totalProducts)}
              helper="Active SKUs in workspace"
              icon={Package}
              variant="blue"
              onClick={() => navigate('/products')}
            />
            <StatCard
              label="Total Stock Quantity"
              value={formatNumber(metrics.totalStockQuantity)}
              helper="Units currently in inventory"
              icon={Boxes}
              variant="indigo"
              onClick={() => navigate('/stock')}
            />
            <StatCard
              label="Total Stock Value"
              value={formatCurrency(metrics.totalStockValue)}
              helper="Valued at purchase price"
              icon={IndianRupee}
              variant="cyan"
            />
            <StatCard
              label="Today's Sales"
              value={formatCurrency(metrics.todaySales)}
              helper="Billed today"
              icon={ShoppingBag}
              variant="green"
              onClick={() => navigate('/sales')}
            />
            <StatCard
              label="Monthly Revenue"
              value={formatCurrency(metrics.monthlyRevenue)}
              helper="Current month total sales"
              icon={TrendingUp}
              variant="blue"
              onClick={() => navigate('/reports')}
            />
            <StatCard
              label="Low Stock Products"
              value={formatNumber(metrics.lowStockProducts)}
              helper="At or below minimum alert"
              icon={AlertTriangle}
              variant={metrics.lowStockProducts > 0 ? 'red' : 'amber'}
              onClick={() => navigate('/products?filter=low')}
            />
          </div>

          <div className="charts-grid">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Monthly Sales &amp; Revenue</h2>
                  <p className="card-subtitle">Revenue trend across recent months</p>
                </div>
              </div>
              <div className="card-body">
                {monthlyChartData.length === 0 ? (
                  <EmptyState
                    title="No monthly sales data yet"
                    description="Create sales bills or connect GET /api/reports/monthly to display this chart."
                  />
                ) : (
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyChartData}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip formatter={(val) => formatCurrency(val)} />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#2563eb"
                          strokeWidth={2.5}
                          fill="url(#revGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Purchase vs Sales</h2>
                  <p className="card-subtitle">Monthly comparison of spending and sales</p>
                </div>
              </div>
              <div className="card-body">
                {monthlyChartData.length === 0 ? (
                  <EmptyState
                    title="No comparison data yet"
                    description="Record purchase and sales bills to compare monthly totals."
                  />
                ) : (
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip formatter={(val) => formatCurrency(val)} />
                        <Legend />
                        <Bar dataKey="purchases" name="Purchases" fill="#0f172a" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="sales" name="Sales" fill="#2563eb" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Top Selling Products</h2>
                  <p className="card-subtitle">Ranked by total units sold</p>
                </div>
              </div>
              <div className="card-body">
                {topProductsData.length === 0 ? (
                  <EmptyState
                    title="No sales recorded yet"
                    description="Top selling items will automatically appear once sales bills are saved."
                  />
                ) : (
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topProductsData} layout="vertical" margin={{ left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" stroke="#64748b" fontSize={12} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke="#64748b"
                          fontSize={12}
                          width={110}
                        />
                        <Tooltip formatter={(val) => `${formatNumber(val)} units`} />
                        <Bar dataKey="quantity" name="Units Sold" fill="#059669" radius={[0, 5, 5, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Stock Category Distribution</h2>
                  <p className="card-subtitle">Units on hand grouped by category</p>
                </div>
              </div>
              <div className="card-body">
                {categoryData.length === 0 ? (
                  <EmptyState
                    title="No categorized stock"
                    description="Add products with stock quantities to visualize category distribution."
                  />
                ) : (
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={98}
                          paddingAngle={3}
                        >
                          {categoryData.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={PIE_COLORS[idx % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => `${formatNumber(val)} units`} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Recent Transactions</h2>
                <p className="card-subtitle">Latest sales and purchase movements</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/stock')}
              >
                Manage Stock
              </button>
            </div>
            <DataTable
              columns={txColumns}
              data={recentTransactions}
              emptyTitle="No recent transactions"
              emptyDescription="Sales bills and purchase bills recorded in this shop will appear here."
            />
          </div>
        </>
      )}
    </div>
  );
}
