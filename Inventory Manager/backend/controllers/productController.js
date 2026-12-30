const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const PurchaseBill = require('../models/PurchaseBill');
const SalesBill = require('../models/SalesBill');
const { normalizeGoogleDriveUrl } = require('../utils/imageHelper');
const { logDatabaseOperation } = require('../utils/devLogger');

const aliases = (product) => ({
  ...product.toObject(),
  currentStock: product.stock,
  minStockAlert: product.minStock,
});

exports.getProducts = async (req, res, next) => {
  try {
    const filter = { shopId: req.user.shopId };
    if (req.query.search) {
      const search = String(req.query.search).trim();
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
      ];
    }
    if (req.query.category) filter.category = req.query.category;
    const products = await Product.find(filter).sort({ name: 1 });
    logDatabaseOperation('products.find', req, { count: products.length });
    res.json({ success: true, message: 'Products retrieved', data: { products: products.map(aliases) } });
  } catch (error) {
    logDatabaseOperation('products.find', req, { error });
    next(error);
  }
};

exports.getProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, shopId: req.user.shopId });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, message: 'Product retrieved', data: { product: aliases(product) } });
  } catch (error) { next(error); }
};

exports.createProduct = async (req, res, next) => {
  try {
    const stock = req.body.stock ?? req.body.currentStock ?? 0;
    const minStock = req.body.minStock ?? req.body.minStockAlert ?? 0;
    const purchasePrice = Number(req.body.purchasePrice);
    const sellingPrice = Number(req.body.sellingPrice);
    const stockNumber = Number(stock);
    const minStockNumber = Number(minStock);

    if (!req.body.name?.trim() || !req.body.sku?.trim() || !req.body.category?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Product name, SKU, and category are required',
      });
    }
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0 ||
        !Number.isFinite(sellingPrice) || sellingPrice < 0 ||
        !Number.isFinite(stockNumber) || stockNumber < 0 ||
        !Number.isFinite(minStockNumber) || minStockNumber < 0) {
      return res.status(400).json({
        success: false,
        message: 'Prices, stock, and minimum stock must be valid non-negative numbers',
      });
    }

    const imageUrl = normalizeGoogleDriveUrl(req.body.imageUrl);
    if (req.body.imageUrl && imageUrl === null) {
      return res.status(400).json({ success: false, message: 'Invalid product image URL' });
    }

    const product = await Product.create({
      shopId: req.user.shopId,
      name: req.body.name.trim(),
      sku: req.body.sku.trim(),
      category: req.body.category.trim(),
      purchasePrice: purchasePrice,
      sellingPrice: sellingPrice,
      stock: stockNumber,
      minStock: minStockNumber,
      unit: req.body.unit || 'pcs',
      imageUrl: imageUrl || '',
      description: req.body.description || '',
    });
    if (stockNumber > 0) {
      await StockTransaction.create({
        shopId: req.user.shopId,
        productId: product._id,
        transactionType: 'ADJUSTMENT_IN',
        quantity: stockNumber,
        previousStock: 0,
        newStock: stockNumber,
        notes: 'Initial stock recorded during product creation',
      });
    }
    logDatabaseOperation('products.create', req, { documentId: String(product._id) });
    res.status(201).json({ success: true, message: 'Product created', data: { product: aliases(product) } });
  } catch (error) {
    logDatabaseOperation('products.create', req, { error });
    next(error);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, shopId: req.user.shopId });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const fields = ['name', 'sku', 'category', 'purchasePrice', 'sellingPrice', 'unit', 'description'];
    fields.forEach((field) => {
      if (req.body[field] !== undefined) product[field] = req.body[field];
    });
    if (req.body.stock !== undefined || req.body.currentStock !== undefined) {
      product.stock = req.body.stock ?? req.body.currentStock;
    }
    if (req.body.minStock !== undefined || req.body.minStockAlert !== undefined) {
      product.minStock = req.body.minStock ?? req.body.minStockAlert;
    }
    if (req.body.imageUrl !== undefined) {
      const normalized = normalizeGoogleDriveUrl(req.body.imageUrl);
      if (normalized === null) return res.status(400).json({ success: false, message: 'Invalid product image URL' });
      product.imageUrl = normalized;
    }
    await product.save();
    res.json({ success: true, message: 'Product updated', data: { product: aliases(product) } });
  } catch (error) { next(error); }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const shopFilter = { _id: req.params.id, shopId: req.user.shopId };
    const [purchase, sale] = await Promise.all([
      PurchaseBill.findOne({ shopId: req.user.shopId, 'items.productId': req.params.id }),
      SalesBill.findOne({ shopId: req.user.shopId, 'items.productId': req.params.id }),
    ]);
    if (purchase || sale) {
      return res.status(409).json({ success: false, message: 'Cannot delete a product used in billing history' });
    }
    const product = await Product.findOneAndDelete(shopFilter);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    await StockTransaction.deleteMany({ shopId: req.user.shopId, productId: product._id });
    res.json({ success: true, message: 'Product deleted', data: {} });
  } catch (error) { next(error); }
};

exports.getProductHistory = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, shopId: req.user.shopId });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    const history = await StockTransaction.find({ shopId: req.user.shopId, productId: product._id })
      .sort({ createdAt: -1 });
    res.json({ success: true, message: 'Product history retrieved', data: { history } });
  } catch (error) { next(error); }
};
