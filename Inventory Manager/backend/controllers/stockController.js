const mongoose = require('mongoose');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');

exports.adjustStock = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let saved;
    await session.withTransaction(async () => {
      const { productId, quantity, type, supplierId, customerId, notes, date } = req.body;
      const qty = Number(quantity);
      if (!mongoose.isValidObjectId(productId) || !Number.isFinite(qty) || qty < 0 || (type !== 'adjust' && qty <= 0)) {
        const error = new Error('A valid product and valid non-negative quantity are required');
        error.status = 400;
        throw error;
      }

      const product = await Product.findOne({ _id: productId, shopId: req.user.shopId }).session(session);
      if (!product) {
        const error = new Error('Product not found');
        error.status = 404;
        throw error;
      }

      let transactionType;
      let newStock;
      if (type === 'add') {
        transactionType = 'ADJUSTMENT_IN';
        newStock = product.stock + qty;
      } else if (type === 'remove') {
        transactionType = 'ADJUSTMENT_OUT';
        if (qty > product.stock) {
          const error = new Error(`Cannot remove more than available stock (${product.stock})`);
          error.status = 400;
          throw error;
        }
        newStock = product.stock - qty;
      } else if (type === 'adjust') {
        newStock = Math.trunc(qty);
        transactionType = newStock >= product.stock ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT';
      } else {
        const error = new Error('Invalid adjustment type');
        error.status = 400;
        throw error;
      }

      if (supplierId) {
        if (!await Supplier.exists({ _id: supplierId, shopId: req.user.shopId })) {
          const error = new Error('Supplier not found in this shop');
          error.status = 404;
          throw error;
        }
      }
      if (customerId) {
        if (!await Customer.exists({ _id: customerId, shopId: req.user.shopId })) {
          const error = new Error('Customer not found in this shop');
          error.status = 404;
          throw error;
        }
      }

      const previousStock = product.stock;
      product.stock = newStock;
      await product.save({ session });
      saved = await StockTransaction.create([{
        shopId: req.user.shopId,
        productId: product._id,
        transactionType,
        quantity: type === 'adjust' ? Math.abs(newStock - previousStock) : qty,
        previousStock,
        newStock,
        supplierId: supplierId || null,
        customerId: customerId || null,
        notes: notes || '',
        createdAt: date ? new Date(date) : new Date(),
      }], { session });
    });
    res.status(201).json({ success: true, message: 'Stock adjusted', data: { transaction: saved[0] } });
  } catch (error) { next(error); }
  finally { await session.endSession(); }
};

exports.getHistory = async (req, res, next) => {
  try {
    const filter = { shopId: req.user.shopId };
    if (req.query.productId) filter.productId = req.query.productId;
    const history = await StockTransaction.find(filter).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, message: 'Stock history retrieved', data: { history } });
  } catch (error) { next(error); }
};
