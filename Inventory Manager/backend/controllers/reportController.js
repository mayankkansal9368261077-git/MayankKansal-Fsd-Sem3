const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');
const PurchaseBill = require('../models/PurchaseBill');
const SalesBill = require('../models/SalesBill');
const StockTransaction = require('../models/StockTransaction');

const dateRange = (req) => {
  const range = {};
  if (req.query.from || req.query.to) {
    range.$gte = req.query.from ? new Date(`${req.query.from}T00:00:00.000Z`) : new Date(0);
    range.$lte = req.query.to ? new Date(`${req.query.to}T23:59:59.999Z`) : new Date();
  }
  return Object.keys(range).length ? range : null;
};

exports.summary = async (req, res, next) => {
  try {
    const shopId = req.user.shopId;
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const startMonth = new Date(startToday.getFullYear(), startToday.getMonth(), 1);

    const [products, todaySales, monthlySales, supplierCount, customerCount] = await Promise.all([
      Product.find({ shopId }),
      SalesBill.aggregate([
        { $match: { shopId, billDate: { $gte: startToday } } },
        { $group: { _id: null, total: { $sum: '$grandTotal' } } },
      ]),
      SalesBill.aggregate([
        { $match: { shopId, billDate: { $gte: startMonth } } },
        { $group: { _id: null, total: { $sum: '$grandTotal' } } },
      ]),
      Supplier.countDocuments({ shopId, active: true }),
      Customer.countDocuments({ shopId, active: true }),
    ]);

    const totalStockQuantity = products.reduce((sum, p) => sum + p.stock, 0);
    const totalStockValue = products.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0);
    const lowStock = products.filter((p) => p.stock <= p.minStock);
    res.json({
      success: true,
      message: 'Dashboard summary retrieved',
      data: { summary: {
        totalProducts: products.length,
        totalStockQuantity,
        totalStockValue,
        todaySales: todaySales[0]?.total || 0,
        monthlyRevenue: monthlySales[0]?.total || 0,
        lowStockProducts: lowStock.length,
        totalSuppliers: supplierCount,
        totalCustomers: customerCount,
      } },
    });
  } catch (error) { next(error); }
};

exports.monthly = async (req, res, next) => {
  try {
    const range = dateRange(req);
    const salesMatch = { shopId: req.user.shopId };
    const purchaseMatch = { shopId: req.user.shopId };
    if (range) {
      salesMatch.billDate = range;
      purchaseMatch.billDate = range;
    }
    const [sales, purchases] = await Promise.all([
      SalesBill.aggregate([
        { $match: salesMatch },
        { $group: {
          _id: { year: { $year: '$billDate' }, month: { $month: '$billDate' } },
          sales: { $sum: '$grandTotal' },
          bills: { $sum: 1 },
        } },
      ]),
      PurchaseBill.aggregate([
        { $match: purchaseMatch },
        { $group: {
          _id: { year: { $year: '$billDate' }, month: { $month: '$billDate' } },
          purchases: { $sum: '$grandTotal' },
        } },
      ]),
    ]);
    const map = new Map();
    sales.forEach((row) => {
      const key = `${row._id.year}-${row._id.month}`;
      map.set(key, { month: `${row._id.year}-${String(row._id.month).padStart(2, '0')}`, sales: row.sales, purchases: 0, revenue: row.sales, bills: row.bills, numberOfBills: row.bills });
    });
    purchases.forEach((row) => {
      const key = `${row._id.year}-${row._id.month}`;
      const existing = map.get(key) || { month: `${row._id.year}-${String(row._id.month).padStart(2, '0')}`, sales: 0, purchases: 0, revenue: 0, bills: 0, numberOfBills: 0 };
      existing.purchases = row.purchases;
      map.set(key, existing);
    });
    const monthly = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
    res.json({ success: true, message: 'Monthly report retrieved', data: { monthly } });
  } catch (error) { next(error); }
};

exports.topProducts = async (req, res, next) => {
  try {
    const range = dateRange(req);
    const match = { shopId: req.user.shopId };
    if (range) match.billDate = range;
    const rows = await SalesBill.aggregate([
      { $match: match },
      { $unwind: '$items' },
      { $group: { _id: '$items.productId', name: { $first: '$items.productName' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: '$items.total' } } },
      { $sort: { quantity: -1 } },
      { $limit: 10 },
    ]);
    res.json({ success: true, message: 'Top products retrieved', data: { topProducts: rows.map((r) => ({ productId: r._id, name: r.name, quantity: r.quantity, revenue: r.revenue })) } });
  } catch (error) { next(error); }
};

exports.lowStock = async (req, res, next) => {
  try {
    const products = await Product.find({ shopId: req.user.shopId, $expr: { $lte: ['$stock', '$minStock'] } }).sort({ stock: 1 });
    res.json({ success: true, message: 'Low stock products retrieved',
      data: { lowStock: products.map((p) => ({ ...p.toObject(), currentStock: p.stock, minStockAlert: p.minStock })) } });
  } catch (error) { next(error); }
};

exports.stockValue = async (req, res, next) => {
  try {
    const rows = await Product.aggregate([
      { $match: { shopId: req.user.shopId } },
      { $group: { _id: null, stockQuantity: { $sum: '$stock' }, stockValue: { $sum: { $multiply: ['$stock', '$purchasePrice'] } } } },
    ]);
    res.json({ success: true, message: 'Stock valuation retrieved',
      data: { stockValue: rows[0]?.stockValue || 0, stockQuantity: rows[0]?.stockQuantity || 0 } });
  } catch (error) { next(error); }
};

exports.transactions = async (req, res, next) => {
  try {
    const range = dateRange(req);
    const filter = { shopId: req.user.shopId };
    if (range) filter.createdAt = range;
    if (req.query.productId) filter.productId = req.query.productId;
    const transactions = await StockTransaction.find(filter).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, message: 'Transactions retrieved', data: { transactions } });
  } catch (error) { next(error); }
};
