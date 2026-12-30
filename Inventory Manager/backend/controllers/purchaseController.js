const mongoose = require('mongoose');
const PurchaseBill = require('../models/PurchaseBill');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const { roundMoney, toPaise, fromPaise } = require('../utils/money');

exports.getPurchases = async (req, res, next) => {
  try {
    const bills = await PurchaseBill.find({ shopId: req.user.shopId })
      .populate('supplierId', 'name phone')
      .sort({ billDate: -1, createdAt: -1 });
    res.json({ success: true, message: 'Purchase bills retrieved',
      data: { purchases: bills.map((b) => ({ ...b.toObject(), supplier: b.supplierId })) } });
  } catch (error) { next(error); }
};

exports.getPurchase = async (req, res, next) => {
  try {
    const bill = await PurchaseBill.findOne({ _id: req.params.id, shopId: req.user.shopId }).populate('supplierId');
    if (!bill) return res.status(404).json({ success: false, message: 'Purchase bill not found' });
    res.json({ success: true, message: 'Purchase bill retrieved',
      data: { purchase: { ...bill.toObject(), supplier: bill.supplierId } } });
  } catch (error) { next(error); }
};

exports.createPurchase = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let savedBill;
    await session.withTransaction(async () => {
      const supplier = await Supplier.findOne({
        _id: req.body.supplierId,
        shopId: req.user.shopId,
        active: true,
      }).session(session);
      if (!supplier) {
        const error = new Error('Supplier not found in this shop');
        error.status = 404;
        throw error;
      }
      if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
        const error = new Error('At least one purchase item is required');
        error.status = 400;
        throw error;
      }

      let subtotalPaise = 0;
      const billItems = [];
      for (const item of req.body.items) {
        const quantity = Number(item.quantity);
        const purchasePrice = Number(item.purchasePrice ?? item.unitPrice);
        const itemDiscount = Number(item.discount || 0);
        const gstPercent = Number(item.gstPercent || req.body.gstPercent || 0);
        if (!quantity || quantity <= 0 || !Number.isFinite(quantity)) throw Object.assign(new Error('Invalid purchase quantity'), { status: 400 });
        if (!Number.isFinite(purchasePrice) || purchasePrice < 0 || !Number.isFinite(itemDiscount) || itemDiscount < 0) throw Object.assign(new Error('Invalid purchase price or discount'), { status: 400 });
        if (gstPercent < 0) throw Object.assign(new Error('GST percentage cannot be negative'), { status: 400 });

        const product = await Product.findOne({ _id: item.productId, shopId: req.user.shopId }).session(session);
        if (!product) throw Object.assign(new Error(`Product not found: ${item.productId}`), { status: 404 });

        const lineSubtotal = toPaise(quantity * purchasePrice);
        const discountPaise = toPaise(itemDiscount);
        const lineTotalPaise = Math.max(0, lineSubtotal - discountPaise);
        subtotalPaise += lineTotalPaise;
        billItems.push({
          productId: product._id,
          productName: product.name,
          quantity,
          purchasePrice: roundMoney(purchasePrice),
          discount: roundMoney(itemDiscount),
          gstPercent,
          total: fromPaise(lineTotalPaise),
        });

        const previousStock = product.stock;
        product.stock = previousStock + quantity;
        await product.save({ session });
      }

      const billDiscountPaise = toPaise(req.body.discount || 0);
      const taxablePaise = Math.max(0, subtotalPaise - billDiscountPaise);
      const itemGstPaise = billItems.reduce((sum, item) =>
        sum + toPaise(fromPaise(taxablePaise) * item.gstPercent / 100), 0);
      const gstAmountPaise = req.body.gstPercent === undefined
        ? itemGstPaise
        : toPaise(fromPaise(taxablePaise) * Number(req.body.gstPercent) / 100);
      const grandTotalPaise = taxablePaise + gstAmountPaise;

      const [bill] = await PurchaseBill.create([{
        shopId: req.user.shopId,
        billNumber: String(req.body.billNumber || '').trim(),
        supplierId: supplier._id,
        billDate: req.body.billDate ? new Date(req.body.billDate) : new Date(),
        items: billItems,
        subtotal: fromPaise(subtotalPaise),
        discount: fromPaise(billDiscountPaise),
        gstAmount: fromPaise(gstAmountPaise),
        grandTotal: fromPaise(grandTotalPaise),
        notes: req.body.notes || '',
      }], { session });

      for (const item of billItems) {
        const product = await Product.findOne({ _id: item.productId, shopId: req.user.shopId }).session(session);
        await StockTransaction.create([{
          shopId: req.user.shopId,
          productId: item.productId,
          transactionType: 'PURCHASE',
          quantity: item.quantity,
          previousStock: product.stock - item.quantity,
          newStock: product.stock,
          supplierId: supplier._id,
          purchaseBillId: bill._id,
          notes: req.body.notes || `Purchase bill ${bill.billNumber}`,
        }], { session });
      }
      savedBill = bill;
    });
    res.status(201).json({ success: true, message: 'Purchase bill saved and stock updated',
      data: { purchase: savedBill } });
  } catch (error) { next(error); }
  finally { await session.endSession(); }
};
